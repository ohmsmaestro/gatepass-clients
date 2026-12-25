import type { Schema } from "@gatepass/api-client";

/**
 * The walk-in request as the resident sees it (SYSTEM_DESIGN 7.3), as pure
 * rules shared by the Home card (16) and the request view (27).
 */
export type WalkInRequest = Schema<"TenantWalkInRequest">;
export type WalkInDecision = "ALLOW" | "DECLINE";

/** The request escalates to a phone call 90 seconds after it is raised: the ring is full at 90 s. */
export const CALL_WINDOW_SECONDS = 90;
/** The answered status row stays on Home this long, then the card goes. */
export const ANSWERED_ROW_MILLISECONDS = 60_000;
/** The countdown is read out at these steps, never every second. */
export const ANNOUNCE_EVERY_SECONDS = 15;

/** Where an undecided request stands on its timeline. */
export type WalkInPhase = "counting" | "calling" | "householdCalling";

export type WalkInOutcome =
  /** Answered; `by` is "you", a household member's first name, or unknown. */
  | { kind: "allowed"; by: "you" | string | undefined }
  | { kind: "declined"; by: "you" | string | undefined }
  /** `WALKIN_ALREADY_DECIDED` with nothing more known. */
  | { kind: "alreadyAnswered" }
  /** Expired, cancelled, turned away or never answered. */
  | { kind: "ended" };

function answeredBy(
  walkInRequest: WalkInRequest,
  viewerFirstName: string,
): "you" | string | undefined {
  const decidedBy = walkInRequest.decidedByFirstName?.trim();
  if (!decidedBy) {
    return undefined;
  }
  return viewerFirstName !== "" &&
    decidedBy.toLowerCase() === viewerFirstName.trim().toLowerCase()
    ? "you"
    : decidedBy;
}

/**
 * What the stored status says happened, or `null` while the request is
 * still open. A request past `expiresAt` has ended whatever its status.
 */
export function outcomeFromRequest(
  walkInRequest: WalkInRequest,
  viewerFirstName: string,
  serverTime: number,
): WalkInOutcome | null {
  switch (walkInRequest.status) {
    case "APPROVED":
      return { kind: "allowed", by: answeredBy(walkInRequest, viewerFirstName) };
    case "DECLINED":
      return {
        kind: "declined",
        by: answeredBy(walkInRequest, viewerFirstName),
      };
    case "NO_ANSWER":
    case "TURNED_AWAY":
    case "CANCELLED":
      return { kind: "ended" };
    case "PENDING":
    case "CALLING":
    case "ESCALATED": {
      const expiresAt = Date.parse(walkInRequest.expiresAt);
      return !Number.isNaN(expiresAt) && serverTime >= expiresAt
        ? { kind: "ended" }
        : null;
    }
  }
}

/** The outcome a refused decision stands for, or `null` when it can be retried. */
export function outcomeFromErrorCode(errorCode: string): WalkInOutcome | null {
  if (errorCode === "WALKIN_ALREADY_DECIDED") {
    return { kind: "alreadyAnswered" };
  }
  if (errorCode === "WALKIN_EXPIRED" || errorCode === "NOT_FOUND") {
    return { kind: "ended" };
  }
  return null;
}

/** Counting down to the call, the resident's call, or the household's. */
export function walkInPhase(
  walkInRequest: WalkInRequest,
  serverTime: number,
): WalkInPhase {
  const householdAt = Date.parse(walkInRequest.householdAt);
  if (
    walkInRequest.status === "ESCALATED" ||
    (!Number.isNaN(householdAt) && serverTime >= householdAt)
  ) {
    return "householdCalling";
  }
  const callAt = Date.parse(walkInRequest.callAt);
  if (
    walkInRequest.status === "CALLING" ||
    Number.isNaN(callAt) ||
    serverTime >= callAt
  ) {
    return "calling";
  }
  return "counting";
}

/** Filled share of the countdown ring: remaining ÷ 90 s, 0 to 1. */
export function countdownRingFraction(secondsLeft: number): number {
  return Math.min(1, Math.max(0, secondsLeft / CALL_WINDOW_SECONDS));
}

/** Whether the countdown is read out at this second (every 15 s, and not at zero). */
export function isAnnouncedSecond(secondsLeft: number): boolean {
  return secondsLeft > 0 && secondsLeft % ANNOUNCE_EVERY_SECONDS === 0;
}

/**
 * The seconds a screen reader is given for the ring: the next announced
 * step at or above the real value, so the label changes every 15 s only.
 */
export function announcedSeconds(secondsLeft: number): number {
  return Math.ceil(secondsLeft / ANNOUNCE_EVERY_SECONDS) * ANNOUNCE_EVERY_SECONDS;
}
