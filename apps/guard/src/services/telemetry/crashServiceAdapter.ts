import { AppError } from "@gatepass/api-client";
import { environment } from "../../app/env";
import {
  scrubCode,
  scrubHttpStatus,
  scrubTraceId,
} from "../../domain/telemetry/scrub";
import {
  type CrashReporter,
  localCrashReporter,
  setCrashReporter,
} from "./crashReporter";

/**
 * The adapter seam for a crash service (GRD-126; SYSTEM_DESIGN section
 * 21). No vendor is chosen and none is bundled: whoever adds one writes a
 * `CrashServiceClient` of a few lines around its SDK and calls
 * `installCrashService(client)` from `bootstrap`. Nothing else changes.
 *
 * The adapter, not the vendor's SDK, decides what leaves the phone. A
 * report holds the error's class name, its code, where it was caught, the
 * build, and the stack as frame positions. It never holds the error's
 * message, which can quote what a guard typed, and every text field goes
 * through the same shape scrubber as the log.
 */
export interface CrashReport {
  /** The error's class name: `TypeError`, `AppError`. */
  errorName: string;
  /** The contract's code for an `AppError`, else the class name. */
  code: string;
  /** Where it was caught: `global`, `bootstrap`, `sync`. */
  origin: string;
  isFatal: boolean;
  status: number | null;
  traceId: string | null;
  appVersion: string;
  /** `functionName (bundle:line:column)` lines; no message line. */
  stackFrames: string[];
}

/** What a crash service's SDK has to do for this app. */
export interface CrashServiceClient {
  send(report: CrashReport): void;
}

const MAXIMUM_STACK_FRAMES = 30;
const MAXIMUM_FRAME_LENGTH = 200;
/** A frame line of Hermes or V8: starts with "at " after its indent. */
const FRAME_PATTERN = /^\s*at\s/;

/**
 * The frame lines of a stack. The first lines of `stack` repeat the
 * message and are left out; a frame is a function name and a position in
 * the bundle, which the app's own code wrote.
 */
function stackFramesOf(error: unknown): string[] {
  if (!(error instanceof Error) || typeof error.stack !== "string") {
    return [];
  }
  return error.stack
    .split("\n")
    .filter((stackLine) => FRAME_PATTERN.test(stackLine))
    .slice(0, MAXIMUM_STACK_FRAMES)
    .map((stackLine) => stackLine.trim().slice(0, MAXIMUM_FRAME_LENGTH));
}

function buildCrashReport(
  error: unknown,
  origin: string,
  isFatal: boolean,
): CrashReport {
  const errorName = error instanceof Error ? error.name : "UNKNOWN_ERROR";
  return {
    errorName: scrubCode(errorName),
    code: scrubCode(error instanceof AppError ? error.code : errorName),
    origin: scrubCode(origin),
    isFatal,
    status: scrubHttpStatus(error instanceof AppError ? error.status : null),
    traceId: scrubTraceId(error instanceof AppError ? error.traceId : null),
    appVersion: environment.appVersion,
    stackFrames: stackFramesOf(error),
  };
}

/**
 * A `CrashReporter` that keeps the local log line and also hands a
 * scrubbed report to the crash service. A client that throws is ignored:
 * the local line is already written.
 */
export function createCrashServiceReporter(
  client: CrashServiceClient,
): CrashReporter {
  return {
    captureError(error, context) {
      localCrashReporter.captureError(error, context);
      try {
        client.send(buildCrashReport(error, context.origin, context.isFatal));
      } catch {
        // A failing crash service must not take the gate down with it.
      }
    },
  };
}

/** Puts a crash service behind `setCrashReporter`; `null` removes it. */
export function installCrashService(client: CrashServiceClient | null): void {
  setCrashReporter(client === null ? null : createCrashServiceReporter(client));
}
