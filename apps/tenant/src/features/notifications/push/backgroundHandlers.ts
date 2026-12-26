import * as Notifications from "expo-notifications";
import { AppState } from "react-native";
import { openDeepLink } from "../../../app/navigation/deepLinks";
import { reportPushDelivered } from "./deliveryReceipt";
import { pushLink, readPushData } from "./pushRouter";
import {
  WALK_IN_RESULT_TYPE,
  answerWalkInFromNotification,
  walkInDecisionOf,
} from "./walkInNotification";

let areHandlersRegistered = false;
/** A response is delivered to every listener; each is handled once. */
const handledResponses = new Set<string>();

/**
 * A tap on a notification or on one of its actions. "Let in" / "Decline"
 * send the decision without opening the app; a plain tap opens the push's
 * link, which waits for the unlock when the app is locked or still starting.
 */
export function handleNotificationResponse(
  response: Notifications.NotificationResponse,
): void {
  const { request } = response.notification;
  const responseKey = `${request.identifier}:${response.notification.date}:${response.actionIdentifier}`;
  if (handledResponses.has(responseKey)) {
    return;
  }
  handledResponses.add(responseKey);

  const pushData = readPushData(request.content.data);
  if (pushData === null) {
    return;
  }
  const decision = walkInDecisionOf(response.actionIdentifier);
  if (decision !== null) {
    void answerWalkInFromNotification(pushData, decision, request.identifier);
    return;
  }
  if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return;
  }
  if (!openDeepLink(pushLink(pushData), { tenancyId: pushData.tenancyId })) {
    openDeepLink("gatepass://notifications");
  }
}

/**
 * Registered from `index.ts`, before any screen exists, so a notification
 * action reaches the app in a process the OS started for it (phone
 * locked, app killed).
 *
 * Every push that reaches the running app (foreground or background) is
 * answered with its delivery receipt
 * (`POST /auth/notifications/{notificationId}/delivered`).
 *
 * In the foreground the OS banner is never drawn: the in-app banner
 * announces the push (`usePushHandling`). A walk-in request stays in the
 * tray so it can still be answered from the lock screen, and what this
 * phone draws itself (the result of an answer) is shown as it is.
 */
export function registerPushBackgroundHandlers(): void {
  if (areHandlersRegistered) {
    return;
  }
  areHandlersRegistered = true;

  Notifications.setNotificationHandler({
    async handleNotification(notification) {
      // The receipt first, and not awaited: it stops the fallback text
      // (15 s for a walk-in request) and must not delay the banner.
      void reportPushDelivered(notification.request.content.data);
      const pushData = readPushData(notification.request.content.data);
      const isOwnResult = pushData?.type === WALK_IN_RESULT_TYPE;
      const isWalkInRequest = pushData?.type === "WALKIN_REQUEST";
      const isInForeground = AppState.currentState === "active";
      const showsAsOsBanner = isOwnResult || !isInForeground;
      return {
        shouldShowBanner: showsAsOsBanner,
        shouldShowList: showsAsOsBanner || isWalkInRequest,
        shouldPlaySound: showsAsOsBanner || isWalkInRequest,
        shouldSetBadge: false,
      };
    },
  });

  Notifications.addNotificationResponseReceivedListener(
    handleNotificationResponse,
  );
}
