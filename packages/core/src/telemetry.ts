/**
 * The telemetry seam shared by every Gatepass client: typed product
 * analytics, crash reports and the redaction both pass through. No vendor
 * is wired here; an app gives `createAnalytics` and `createCrashReporter`
 * a transport, and until a vendor is chosen the transports below discard
 * everything, so nothing leaves the device.
 */

/** Analytics properties are ids, enums, counts and flags; never free text. */
export type AnalyticsPropertyValue = string | number | boolean | null;

export type AnalyticsProperties = Readonly<
  Record<string, AnalyticsPropertyValue | undefined>
>;

/** One recorded event, ready for a transport. */
export interface AnalyticsEvent {
  name: string;
  properties: Record<string, AnalyticsPropertyValue>;
  /** ISO time the event happened on the device. */
  occurredAt: string;
}

/** Who the events belong to: a hashed user id and the estate code only. */
export interface AnalyticsIdentity {
  hashedUserId: string | null;
  estateCode: string | null;
}

/** Sends a batch to the vendor. Rejects when the batch must be tried again. */
export interface AnalyticsTransport {
  send(
    events: readonly AnalyticsEvent[],
    identity: AnalyticsIdentity,
  ): Promise<void>;
}

/** Keeps the events that are waiting for a connection across app starts. */
export interface AnalyticsQueueStorage {
  read(): Promise<string | null>;
  write(serializedQueue: string): Promise<void>;
}

/** The transport until a vendor is chosen: accepts and drops every batch. */
export const discardingAnalyticsTransport: AnalyticsTransport = {
  async send() {
    // Nothing leaves the device.
  },
};

const MAXIMUM_QUEUED_EVENTS = 200;
const FLUSH_BATCH_SIZE = 50;

/**
 * An event with no required property may be tracked without a second
 * argument; one with a required property must be given its properties.
 */
type TrackArguments<Properties> =
  Record<string, never> extends Properties
    ? [properties?: Properties]
    : [properties: Properties];

/**
 * `EventMap` is an interface with one member per event: the event name
 * and the properties it takes (`AnalyticsProperties`).
 */
export interface Analytics<EventMap extends object> {
  /**
   * Records an event. Unknown names and unknown properties do not compile.
   *
   * ```ts
   * analytics.track("pass_created", { type: "GUEST", offline: false });
   * ```
   */
  track<EventName extends keyof EventMap & string>(
    eventName: EventName,
    ...trackArguments: TrackArguments<EventMap[EventName]>
  ): void;
  identify(identity: AnalyticsIdentity): void;
  /** Sign-out: forgets the identity and drops what was not sent. */
  reset(): void;
  /** Tells the queue whether a connection exists; going online flushes. */
  setOnline(isOnline: boolean): void;
  /** Sends what is queued. Resolves when the queue is empty or a send failed. */
  flush(): Promise<void>;
  /** Events waiting to be sent. */
  queuedEventCount(): number;
}

interface AnalyticsOptions {
  transport?: AnalyticsTransport;
  /** Off, `track` does nothing: the build flag that disables analytics per environment. */
  isEnabled?: boolean;
  queueStorage?: AnalyticsQueueStorage;
  /** Injected in checks; the device clock otherwise. */
  now?: () => Date;
}

function withoutUndefined(
  properties: AnalyticsProperties,
): Record<string, AnalyticsPropertyValue> {
  const definedProperties: Record<string, AnalyticsPropertyValue> = {};
  for (const [propertyName, propertyValue] of Object.entries(properties)) {
    if (propertyValue !== undefined) {
      definedProperties[propertyName] =
        typeof propertyValue === "string"
          ? redactSensitiveText(propertyValue)
          : propertyValue;
    }
  }
  return definedProperties;
}

/**
 * Builds the analytics object of an app from its event map. Events queue
 * while the device is offline (at most 200, oldest dropped) and flush in
 * order on reconnect; text properties pass the redaction as a last guard.
 */
export function createAnalytics<EventMap extends object>({
  transport = discardingAnalyticsTransport,
  isEnabled = true,
  queueStorage,
  now = () => new Date(),
}: AnalyticsOptions = {}): Analytics<EventMap> {
  let identity: AnalyticsIdentity = { hashedUserId: null, estateCode: null };
  let queue: AnalyticsEvent[] = [];
  let isOnline = true;
  let flushInProgress: Promise<void> | null = null;
  let hasRestoredQueue = queueStorage === undefined;

  function saveQueue(): void {
    void queueStorage?.write(JSON.stringify(queue)).catch(() => undefined);
  }

  async function restoreQueue(): Promise<void> {
    if (hasRestoredQueue || queueStorage === undefined) {
      return;
    }
    hasRestoredQueue = true;
    try {
      const serializedQueue = await queueStorage.read();
      const storedQueue: unknown =
        serializedQueue === null ? [] : JSON.parse(serializedQueue);
      if (Array.isArray(storedQueue)) {
        // Stored events are older than anything tracked since the start.
        queue = [...(storedQueue as AnalyticsEvent[]), ...queue].slice(
          -MAXIMUM_QUEUED_EVENTS,
        );
      }
    } catch {
      // An unreadable queue is dropped; analytics never blocks the app.
    }
  }

  async function sendQueue(): Promise<void> {
    await restoreQueue();
    while (isOnline && queue.length > 0) {
      const batch = queue.slice(0, FLUSH_BATCH_SIZE);
      try {
        await transport.send(batch, identity);
      } catch {
        // Kept for the next flush.
        return;
      }
      queue = queue.slice(batch.length);
      saveQueue();
    }
  }

  function flush(): Promise<void> {
    flushInProgress ??= sendQueue().finally(() => {
      flushInProgress = null;
    });
    return flushInProgress;
  }

  return {
    track(eventName, ...trackArguments) {
      if (!isEnabled) {
        return;
      }
      queue = [
        ...queue,
        {
          name: eventName,
          properties: withoutUndefined(
            (trackArguments[0] ?? {}) as AnalyticsProperties,
          ),
          occurredAt: now().toISOString(),
        },
      ].slice(-MAXIMUM_QUEUED_EVENTS);
      saveQueue();
      if (isOnline) {
        void flush();
      }
    },
    identify(newIdentity) {
      identity = newIdentity;
    },
    reset() {
      identity = { hashedUserId: null, estateCode: null };
      queue = [];
      saveQueue();
    },
    setOnline(isNowOnline) {
      const wasOffline = !isOnline;
      isOnline = isNowOnline;
      if (isNowOnline && wasOffline) {
        void flush();
      }
    },
    flush,
    queuedEventCount: () => queue.length,
  };
}

const REDACTED = "[redacted]";

/**
 * What the redaction removes, in this order:
 * bearer and JSON web tokens, Gatepass references (`GP-RNT-8K4Q2M`),
 * phone numbers (E.164 and Nigerian national), electricity tokens (20
 * digits, grouped or not) and any run of six or more digits (gate codes,
 * one-time codes, account and meter numbers).
 */
const REDACTION_PATTERNS: readonly RegExp[] = [
  /\bBearer\s+[\w.~+/-]+=*/gi,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
  /\bGP-[A-Z]{2,5}-[A-Z0-9]{4,}\b/g,
  /\+\d[\d\s-]{8,16}\d/g,
  /\b0[789]\d[\s-]?\d{3}[\s-]?\d{4,5}\b/g,
  /\b\d{4}(?:[\s-]?\d{4}){4}\b/g,
  /\b\d{3}[\s-]\d{3}\b/g,
  /\d{6,}/g,
];

/**
 * Strips phone numbers, six-digit and twenty-digit sequences, tokens and
 * payment references from text before it reaches a breadcrumb, a crash
 * report or an analytics property.
 *
 * ```ts
 * redactSensitiveText("Code 482 913 sent to +234 803 412 7781");
 * // "Code [redacted] sent to [redacted]"
 * ```
 */
export function redactSensitiveText(text: string): string {
  return REDACTION_PATTERNS.reduce(
    (redactedText, pattern) => redactedText.replace(pattern, REDACTED),
    text,
  );
}

/** What a crash report carries besides the error. Ids and codes only. */
export interface CrashContext {
  /** App version, build number and over-the-air update id of the running bundle. */
  release?: string;
  build?: string;
  updateId?: string;
  /** The route on screen when it happened. */
  routeName?: string;
  /** `traceId` and `code` of the API error behind it, when there is one. */
  traceId?: string;
  errorCode?: string;
  componentStack?: string;
}

/** A crash report after redaction: what a vendor transport receives. */
export interface CrashReport extends CrashContext {
  errorName: string;
  message: string;
  stack?: string;
  occurredAt: string;
}

export interface CrashTransport {
  send(report: CrashReport): void;
}

/** The transport until a vendor is chosen: drops every report. */
export const discardingCrashTransport: CrashTransport = {
  send() {
    // Nothing leaves the device.
  },
};

export interface CrashReporter {
  /** Adds to the context of every later report (release, route name). */
  setContext(context: CrashContext): void;
  /** Reports a crash or a handled problem; the message and stack are redacted. */
  report(error: unknown, context?: CrashContext): void;
}

function readText(source: object, fieldName: string): string | undefined {
  const fieldValue = (source as Record<string, unknown>)[fieldName];
  return typeof fieldValue === "string" && fieldValue.length > 0
    ? fieldValue
    : undefined;
}

/**
 * Builds the crash reporter of an app. An error that carries `code` and
 * `traceId` (the API client's `AppError`) contributes both to the report.
 */
export function createCrashReporter(
  transport: CrashTransport = discardingCrashTransport,
  now: () => Date = () => new Date(),
): CrashReporter {
  let sharedContext: CrashContext = {};
  return {
    setContext(context) {
      sharedContext = { ...sharedContext, ...context };
    },
    report(error, context = {}) {
      const errorObject =
        typeof error === "object" && error !== null ? error : {};
      transport.send({
        ...sharedContext,
        ...context,
        traceId: context.traceId ?? readText(errorObject, "traceId"),
        errorCode: context.errorCode ?? readText(errorObject, "code"),
        componentStack:
          context.componentStack === undefined
            ? undefined
            : redactSensitiveText(context.componentStack),
        errorName: readText(errorObject, "name") ?? "Error",
        message: redactSensitiveText(
          readText(errorObject, "message") ?? String(error),
        ),
        stack: ((stack) =>
          stack === undefined ? undefined : redactSensitiveText(stack))(
          readText(errorObject, "stack"),
        ),
        occurredAt: now().toISOString(),
      });
    },
  };
}
