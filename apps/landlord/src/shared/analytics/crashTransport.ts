import {
  type CrashReport,
  type CrashTransport,
  discardingCrashTransport,
} from "@gatepass/core";

/**
 * Where crash reports go (LND-116). The landlord app carries no vendor
 * SDK: `createCrashReporter` (packages/core) redacts a report and hands it
 * to a transport, and this file is the only transport. It posts the
 * report as JSON to one HTTPS endpoint, so choosing a vendor (or an
 * ingest of our own) is a configuration change:
 *
 *   CRASH_REPORT_URL   the endpoint a report is posted to
 *   CRASH_REPORT_KEY   optional public ingest key, sent as `X-Crash-Report-Key`
 *
 * Both are read by app.config.ts at build time into `extra`. The key is
 * the kind that ships in every app bundle (it only allows writing
 * reports); it is not a server secret. With no URL set, every report is
 * dropped and nothing leaves the phone, as before.
 */
export interface CrashTransportSettings {
  /** `extra.crashReportUrl`; unset or not HTTPS means reports are dropped. */
  endpointUrl: string | undefined;
  /** `extra.crashReportKey` */
  publicKey: string | undefined;
  /** "dev", "staging" or "production": lets one endpoint tell builds apart. */
  environmentName: string;
  /** Plain HTTP is accepted for a development build's local collector only. */
  allowsInsecureEndpoint: boolean;
}

/** What is posted: the redacted report and where it came from. Nothing else. */
export interface CrashEnvelope {
  schemaVersion: 1;
  application: "landlord";
  environment: string;
  report: CrashReport;
}

interface CrashTransportDependencies {
  /** Injected in checks; the global `fetch` otherwise. */
  send?: (
    endpointUrl: string,
    request: {
      method: "POST";
      headers: Record<string, string>;
      body: string;
    },
  ) => Promise<unknown>;
}

/**
 * A bundle that crashes on every render must not flood the endpoint or
 * the person's data plan: at most this many reports leave per app start.
 */
export const MAXIMUM_REPORTS_PER_START = 20;

/** Stacks are cut to this length; the top frames are the useful ones. */
export const MAXIMUM_STACK_LENGTH = 8_000;

const CRASH_REPORT_KEY_HEADER = "X-Crash-Report-Key";

function shortened(text: string | undefined): string | undefined {
  return text === undefined || text.length <= MAXIMUM_STACK_LENGTH
    ? text
    : text.slice(0, MAXIMUM_STACK_LENGTH);
}

function isAcceptedEndpoint(
  endpointUrl: string,
  allowsInsecureEndpoint: boolean,
): boolean {
  if (endpointUrl.startsWith("https://")) {
    return true;
  }
  return allowsInsecureEndpoint && endpointUrl.startsWith("http://");
}

/** The envelope of one report, as the transport posts it. */
export function crashEnvelope(
  report: CrashReport,
  environmentName: string,
): CrashEnvelope {
  return {
    schemaVersion: 1,
    application: "landlord",
    environment: environmentName,
    report: {
      ...report,
      stack: shortened(report.stack),
      componentStack: shortened(report.componentStack),
    },
  };
}

/**
 * The transport of this build. A report is posted once and never tried
 * again; a failed post is dropped, because reporting a crash must not
 * cause another problem. No session token, cookie or device id is sent.
 */
export function createCrashTransport(
  settings: CrashTransportSettings,
  { send = fetch }: CrashTransportDependencies = {},
): CrashTransport {
  const endpointUrl = settings.endpointUrl?.trim();
  if (
    endpointUrl === undefined ||
    endpointUrl.length === 0 ||
    !isAcceptedEndpoint(endpointUrl, settings.allowsInsecureEndpoint)
  ) {
    return discardingCrashTransport;
  }
  const publicKey = settings.publicKey?.trim();
  let sentReportCount = 0;
  return {
    send(report) {
      if (sentReportCount >= MAXIMUM_REPORTS_PER_START) {
        return;
      }
      sentReportCount += 1;
      try {
        void send(endpointUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(publicKey ? { [CRASH_REPORT_KEY_HEADER]: publicKey } : {}),
          },
          body: JSON.stringify(crashEnvelope(report, settings.environmentName)),
        }).catch(() => undefined);
      } catch {
        // A report that cannot be sent is dropped.
      }
    },
  };
}
