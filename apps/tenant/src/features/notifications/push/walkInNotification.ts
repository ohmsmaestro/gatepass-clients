import { AppError, createGatepassApiClient } from "@gatepass/api-client";
import { firstNameOf, formatTime } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import * as Crypto from "expo-crypto";
import * as Notifications from "expo-notifications";
import { environment } from "../../../app/env";
import { CLIENT_NAME, refreshAccessToken } from "../../../app/session";
import { copy } from "../../../copy/en";
import { resolveTenantContext } from "../../../lib/access";
import { analytics } from "../../../lib/analytics";
import {
  PUSH_CHANNELS,
  WALK_IN_ACTIONS,
  WALK_IN_CATEGORY,
} from "./pushChannels";
import type { PushData } from "./pushRouter";

/**
 * The walk-in request as a notification (27 · Walk-in approval on lock
 * screen (Approval.dc.html), TEN-159): answering it from the lock screen
 * with the app killed, replacing it with the result, and removing it when
 * the request was answered elsewhere.
 *
 * Nothing here needs React: the action handler is registered from
 * `index.ts` and may run in a process that never draws a screen.
 */

export type WalkInDecision = "ALLOW" | "DECLINE";

/** SYSTEM_DESIGN section 11: 8 s in the notification action handler. */
const DECISION_TIMEOUT_MILLISECONDS = 8_000;
const DECISION_TRIES = 2;

const WALK_IN_REQUEST_TYPE = "WALKIN_REQUEST";
/** `data.type` of the result this phone draws itself. */
export const WALK_IN_RESULT_TYPE = "WALKIN_RESULT";

function resultIdentifier(requestId: string): string {
  return `walk-in-${requestId}`;
}

/** The decision of a notification action, or `null` for a plain tap. */
export function walkInDecisionOf(
  actionIdentifier: string,
): WalkInDecision | null {
  if (actionIdentifier === WALK_IN_ACTIONS.allow) {
    return "ALLOW";
  }
  return actionIdentifier === WALK_IN_ACTIONS.decline ? "DECLINE" : null;
}

/**
 * The `Idempotency-Key` of one answer to one request. The platform takes
 * only a UUID, so the two are hashed into one: the same request and
 * decision always give the same key, and a retry can never decide twice.
 */
export async function walkInIdempotencyKey(
  requestId: string,
  decision: WalkInDecision,
): Promise<string> {
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `walk-in-decision:${requestId}:${decision}`,
  );
  const hexadecimal = digest.slice(0, 32).split("");
  // Version 4, variant 1, as the platform's UUID check expects.
  hexadecimal[12] = "4";
  hexadecimal[16] = (
    (parseInt(hexadecimal[16] ?? "0", 16) & 0x3) |
    0x8
  ).toString(16);
  const text = hexadecimal.join("");
  return [
    text.slice(0, 8),
    text.slice(8, 12),
    text.slice(12, 16),
    text.slice(16, 20),
    text.slice(20, 32),
  ].join("-");
}

/**
 * The homes to try the decision in: the one the push names, then the
 * active one, then the user's others (the push may not name it, P-15).
 */
function candidateTenancyIds(pushTenancyId: string | undefined): string[] {
  const { memberships, activeTenancyId } = useSessionStore.getState();
  const tenancyIds = [
    pushTenancyId,
    activeTenancyId ?? undefined,
    ...(memberships?.tenancies ?? [])
      .filter((tenancy) => tenancy.status !== "INVITED")
      .map((tenancy) => tenancy.tenancyId),
    ...(memberships?.householdOf ?? [])
      .filter((household) => household.status === "ACTIVE")
      .map((household) => household.tenancyId),
  ].filter((tenancyId): tenancyId is string => tenancyId !== undefined);
  return [...new Set(tenancyIds)];
}

/**
 * Makes the session usable in a process that has just been started for
 * the action: the account snapshot gives the homes, and the stored refresh
 * token gives an access token (the extra round trip of a push that came
 * without an action token). `false` when there is no session.
 */
async function restoreSessionForAction(): Promise<boolean> {
  const session = useSessionStore.getState();
  if (session.memberships === null) {
    const storedAccount = await session.readStoredAccount();
    if (storedAccount !== null) {
      await session.setAccount(storedAccount);
    }
  }
  if (useSessionStore.getState().accessToken !== null) {
    return true;
  }
  return (await refreshAccessToken()) !== null;
}

type DecisionOutcome =
  | { kind: "sent" }
  | { kind: "alreadyAnswered" }
  | { kind: "ended" }
  | { kind: "failed" };

/** What the platform said to one try of a decision. */
function outcomeOfRefusal(thrownValue: unknown): DecisionOutcome | null {
  if (!(thrownValue instanceof AppError)) {
    return null;
  }
  if (thrownValue.code === "WALKIN_ALREADY_DECIDED") {
    return { kind: "alreadyAnswered" };
  }
  if (thrownValue.code === "WALKIN_EXPIRED") {
    return { kind: "ended" };
  }
  return null;
}

/**
 * Sends the decision with the `actionToken` of the push (SYSTEM_DESIGN
 * 8.3): a single-use bearer for this request's decision only, so the
 * answer needs no session and no refresh round trip with the app killed.
 * `null` when the platform does not take the token (already used, revoked
 * with the session): the caller then answers with the session.
 */
async function sendDecisionWithActionToken(
  requestId: string,
  decision: WalkInDecision,
  actionToken: string,
  pushTenancyId: string | undefined,
  idempotencyKey: string,
): Promise<DecisionOutcome | null> {
  const actionClient = createGatepassApiClient({
    baseUrl: environment.apiUrl,
    getAccessToken: () => actionToken,
    getDefaultHeaders: () => ({ "X-Client": CLIENT_NAME }),
    requestTimeoutMilliseconds: DECISION_TIMEOUT_MILLISECONDS,
  });
  for (let attempt = 0; attempt < DECISION_TRIES; attempt += 1) {
    try {
      await actionClient.POST("/tenant/walk-in-requests/{id}/decision", {
        params: {
          path: { id: requestId },
          header: {
            "X-Tenancy-Id":
              pushTenancyId ??
              useSessionStore.getState().activeTenancyId ??
              "",
            "Idempotency-Key": idempotencyKey,
          },
        },
        body: { decision },
      });
      return { kind: "sent" };
    } catch (thrownValue) {
      const refusedOutcome = outcomeOfRefusal(thrownValue);
      if (refusedOutcome !== null) {
        return refusedOutcome;
      }
      if (!(thrownValue instanceof AppError && thrownValue.isNetworkError)) {
        // The token was not taken: the session may still answer.
        return null;
      }
      // A transport failure: the second try follows at once.
    }
  }
  return { kind: "failed" };
}

async function sendDecision(
  requestId: string,
  decision: WalkInDecision,
  pushTenancyId: string | undefined,
  actionToken: string | undefined,
): Promise<DecisionOutcome> {
  const idempotencyKey = await walkInIdempotencyKey(requestId, decision);
  if (actionToken !== undefined && actionToken !== "") {
    const tokenOutcome = await sendDecisionWithActionToken(
      requestId,
      decision,
      actionToken,
      pushTenancyId,
      idempotencyKey,
    );
    if (tokenOutcome !== null) {
      return tokenOutcome;
    }
  }
  const actionClient = createGatepassApiClient({
    baseUrl: environment.apiUrl,
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshAccessToken,
    getDefaultHeaders: () => ({ "X-Client": CLIENT_NAME }),
    requestTimeoutMilliseconds: DECISION_TIMEOUT_MILLISECONDS,
  });

  for (let attempt = 0; attempt < DECISION_TRIES; attempt += 1) {
    try {
      if (!(await restoreSessionForAction())) {
        return { kind: "failed" };
      }
      for (const tenancyId of candidateTenancyIds(pushTenancyId)) {
        try {
          await actionClient.POST("/tenant/walk-in-requests/{id}/decision", {
            params: {
              path: { id: requestId },
              header: {
                "X-Tenancy-Id": tenancyId,
                "Idempotency-Key": idempotencyKey,
              },
            },
            body: { decision },
          });
          return { kind: "sent" };
        } catch (thrownValue) {
          const isOtherHome =
            thrownValue instanceof AppError &&
            (thrownValue.code === "ACCESS_DENIED" ||
              thrownValue.code === "NOT_FOUND");
          if (!isOtherHome) {
            throw thrownValue;
          }
          // The request belongs to another of the user's homes: try the next.
        }
      }
      return { kind: "ended" };
    } catch (thrownValue) {
      const refusedOutcome = outcomeOfRefusal(thrownValue);
      if (refusedOutcome !== null) {
        return refusedOutcome;
      }
      if (thrownValue instanceof AppError && !thrownValue.isNetworkError) {
        return { kind: "failed" };
      }
      // A transport failure: the second try follows at once.
    }
  }
  return { kind: "failed" };
}

function resultWords(
  outcome: DecisionOutcome,
  decision: WalkInDecision,
  values: Readonly<Record<string, string>>,
): { title: string; body?: string } {
  const walkInCopy = copy.notifications.push.walkIn;
  const visitorFirstName = firstNameOf(values.visitorName ?? "");
  const gateName = values.gateName ?? values.gate ?? "";
  const guardFirstName = values.guardFirstName ?? "";
  switch (outcome.kind) {
    case "sent":
      return {
        title:
          decision === "ALLOW"
            ? walkInCopy.letInResult(visitorFirstName)
            : walkInCopy.declinedResult(visitorFirstName),
        body:
          guardFirstName && gateName
            ? walkInCopy.resultDetail(guardFirstName, gateName)
            : walkInCopy.resultDetailNoGuard,
      };
    case "alreadyAnswered":
      return { title: walkInCopy.alreadyAnswered };
    case "ended":
      return { title: walkInCopy.ended };
    case "failed":
      return { title: walkInCopy.sendFailed };
  }
}

/** Removes every notification of one walk-in request from the tray. */
export async function dismissWalkInNotifications(
  requestId: string,
  options?: { keepResult?: boolean },
): Promise<void> {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((notification) => {
          const data = notification.request.content.data ?? {};
          const isResult = data.type === WALK_IN_RESULT_TYPE;
          const isAboutRequest =
            data.requestId === requestId ||
            (data.type === WALK_IN_REQUEST_TYPE && data.id === requestId) ||
            notification.request.identifier === resultIdentifier(requestId);
          return isAboutRequest && !(isResult && options?.keepResult === true);
        })
        .map((notification) =>
          Notifications.dismissNotificationAsync(
            notification.request.identifier,
          ),
        ),
    );
  } catch {
    // The OS removes the request by itself when it expires.
  }
}

/** Called once the app's own screens have the answer too. */
type DecisionListener = (requestId: string, tenancyId?: string) => void;
let decisionListener: DecisionListener | null = null;

/** The running app refreshes Home and the request when an action was sent. */
export function setWalkInDecisionListener(
  listener: DecisionListener | null,
): void {
  decisionListener = listener;
}

/**
 * "Let in" / "Decline" on the notification: sends the decision (two tries,
 * 8 s each) and replaces the request with the result: "You let Chinedu
 * in" / "Musa at Gate 1 has your answer", "Already answered", "This
 * request has ended." or "Couldn't send your answer. Open Gatepass or
 * answer the call." Never throws.
 */
export async function answerWalkInFromNotification(
  pushData: PushData,
  decision: WalkInDecision,
  originalIdentifier: string,
): Promise<void> {
  const requestId = pushData.id;
  if (requestId === undefined) {
    return;
  }
  let outcome: DecisionOutcome;
  try {
    outcome = await sendDecision(
      requestId,
      decision,
      pushData.tenancyId,
      pushData.values.actionToken,
    );
  } catch {
    outcome = { kind: "failed" };
  }
  analytics.track("walkin_answered", {
    surface: "lock_screen",
    decision: decision === "ALLOW" ? "approved" : "denied",
    result:
      outcome.kind === "sent"
        ? "ok"
        : outcome.kind === "alreadyAnswered"
          ? "already_decided"
          : outcome.kind === "ended"
            ? "expired"
            : "failed",
  });
  const { title, body } = resultWords(outcome, decision, pushData.values);
  try {
    await Notifications.dismissNotificationAsync(originalIdentifier);
    await dismissWalkInNotifications(requestId);
    await Notifications.scheduleNotificationAsync({
      identifier: resultIdentifier(requestId),
      content: {
        title,
        body,
        data: {
          type: WALK_IN_RESULT_TYPE,
          requestId,
          tenancyId: pushData.tenancyId,
          // A failed answer opens the request so it can be sent from the app.
          deepLink:
            outcome.kind === "failed"
              ? `gatepass://walk-in/${requestId}`
              : "gatepass://home",
        },
      },
      trigger: { channelId: PUSH_CHANNELS.gateActivity },
    });
  } catch {
    // The answer was still sent; Home shows the same result.
  }
  if (outcome.kind !== "failed") {
    decisionListener?.(requestId, pushData.tenancyId);
  }
}

/**
 * Draws the request from a data-only message that arrived while the app
 * was running (the platform's Android form of `WALKIN_REQUEST`): title,
 * "No pass. Says: …", the time of the call, and the two actions. The
 * countdown of the design needs the OS chronometer, which the script layer
 * cannot draw; the time of the call is written instead.
 */
export async function presentWalkInRequest(pushData: PushData): Promise<void> {
  const requestId = pushData.id;
  if (requestId === undefined) {
    return;
  }
  const walkInCopy = copy.notifications.push.walkIn;
  const { values } = pushData;
  const { memberships, activeTenancyId } = useSessionStore.getState();
  const unitLabel =
    values.unitLabel ??
    resolveTenantContext(memberships, pushData.tenancyId ?? activeTenancyId)
      ?.unitLabel ??
    "";
  const purposeKey = values.purpose as keyof typeof walkInCopy.purpose;
  const purposeWords =
    values.purposeText?.trim() ||
    (purposeKey in walkInCopy.purpose
      ? walkInCopy.purpose[purposeKey]
      : walkInCopy.purpose.VISITOR);
  const callAt = Date.parse(values.callAt ?? "");
  const bodyLines = [
    walkInCopy.body(purposeWords, unitLabel),
    ...(Number.isNaN(callAt) ? [] : [walkInCopy.callLine(formatTime(callAt))]),
  ];
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: resultIdentifier(requestId),
      content: {
        title: walkInCopy.title(
          values.visitorName ?? "",
          values.gateName ?? values.gate ?? "",
        ),
        body: bodyLines.join("\n"),
        categoryIdentifier: WALK_IN_CATEGORY,
        sound: "default",
        priority: Notifications.AndroidNotificationPriority.MAX,
        interruptionLevel: "timeSensitive",
        data: {
          ...values,
          type: WALK_IN_REQUEST_TYPE,
          id: requestId,
          requestId,
        },
      },
      trigger: { channelId: PUSH_CHANNELS.gateRequests },
    });
  } catch {
    // Home shows the request card all the same.
  }
}
