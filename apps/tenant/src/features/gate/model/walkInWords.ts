import { firstNameOf } from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { WalkInOutcome, WalkInRequest } from "./walkInState";

/** What the visitor said they came for: the guard's words, else the kind of visit. */
export function walkInPurposeWords(walkInRequest: WalkInRequest): string {
  return (
    walkInRequest.purposeText?.trim() ||
    copy.home.walkIn.purpose[walkInRequest.purpose]
  );
}

/** The heading of a settled request: "You let Chinedu in", "Chuka already let Chinedu in", … */
export function outcomeHeadline(
  outcome: WalkInOutcome,
  walkInRequest: WalkInRequest,
): string {
  const walkInCopy = copy.gate.walkIn;
  const visitorFirstName = firstNameOf(walkInRequest.visitorName);
  switch (outcome.kind) {
    case "allowed":
      if (outcome.by === "you") {
        return walkInCopy.youLetIn(visitorFirstName);
      }
      return outcome.by === undefined
        ? walkInCopy.wasLetIn(visitorFirstName)
        : walkInCopy.someoneLetIn(outcome.by, visitorFirstName);
    case "declined":
      if (outcome.by === "you") {
        return walkInCopy.youDeclined(visitorFirstName);
      }
      return outcome.by === undefined
        ? walkInCopy.wasDeclined(visitorFirstName)
        : walkInCopy.someoneDeclined(outcome.by, visitorFirstName);
    case "alreadyAnswered":
      return walkInCopy.alreadyAnswered;
    case "ended":
      return walkInCopy.ended;
  }
}

/** The line under the heading: "Musa at Gate 1 has your answer", only for the viewer's own answer. */
export function outcomeDetail(
  outcome: WalkInOutcome,
  walkInRequest: WalkInRequest,
): string | undefined {
  return (outcome.kind === "allowed" || outcome.kind === "declined") &&
    outcome.by === "you"
    ? copy.gate.walkIn.guardHasAnswer(
        walkInRequest.guardFirstName,
        walkInRequest.gate,
      )
    : undefined;
}

/** The one-line status row the Home card (16) turns into. */
export function outcomeRowMessage(
  outcome: WalkInOutcome,
  walkInRequest: WalkInRequest,
): string {
  const visitorFirstName = firstNameOf(walkInRequest.visitorName);
  const isOwnOrUnknown =
    (outcome.kind === "allowed" || outcome.kind === "declined") &&
    (outcome.by === "you" || outcome.by === undefined);
  if (outcome.kind === "allowed" && isOwnOrUnknown) {
    return copy.home.walkIn.letInResult(visitorFirstName, walkInRequest.gate);
  }
  if (outcome.kind === "declined" && isOwnOrUnknown) {
    return copy.home.walkIn.declinedResult(
      visitorFirstName,
      walkInRequest.gate,
    );
  }
  if (outcome.kind === "ended") {
    return copy.home.walkIn.expired(walkInRequest.gate, visitorFirstName);
  }
  return outcomeHeadline(outcome, walkInRequest);
}
