import type { GatepassApiClient } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { deliverLandlordTarget } from "../../navigation/targetDelivery";
import {
  type NotificationData,
  targetFromLink,
  targetFromNotification,
} from "../../navigation/targets";
import { afterPushReceived } from "../api/invalidate";
import { resolveLandlordContext } from "../bootstrap/landlordContext";
import { copy } from "../copy/en";
import { analytics } from "../analytics/analytics";

/**
 * `data.type` and the ids of a push (platform §8.3). The platform builds
 * no `data.id` or `data.deepLink`: the route comes from the type and ids.
 */
function readPushData(notification: Notifications.Notification): {
  notificationType: string;
  data: NotificationData;
} {
  const data = (notification.request.content.data ?? {}) as NotificationData;
  return {
    notificationType: typeof data.type === "string" ? data.type : "",
    data,
  };
}

/**
 * Whether a push is for someone else: the phone is signed out, or the
 * push names a landlord profile (`data.landlordProfileId`) that is not the
 * one the app acts for. Such a push is neither opened nor shown.
 */
function isPushForAnotherAccount(data: NotificationData): boolean {
  const session = useSessionStore.getState();
  if (session.status === "signedOut" || session.memberships === null) {
    return true;
  }
  const pushedProfileId = data.landlordProfileId;
  if (typeof pushedProfileId !== "string" || pushedProfileId.length === 0) {
    return false;
  }
  return (
    resolveLandlordContext(session.memberships)?.landlordProfileId !==
    pushedProfileId
  );
}

/** Pushes this run already sent a receipt for, by `data.notificationId`. */
const receiptedNotificationIds = new Set<string>();

/**
 * `POST /auth/notifications/{notificationId}/delivered`: tells the
 * platform that the phone got a push, so the text message that waits as
 * its fallback is not sent (platform SYSTEM_DESIGN section 11). Sent once
 * per push for the signed-in person's own inbox row; the data-only pushes
 * carry no `notificationId` and get no receipt. A failure is dropped: the
 * only cost is the fallback text.
 */
function reportPushDelivered(
  apiClient: GatepassApiClient,
  data: NotificationData,
): void {
  const notificationId = data.notificationId;
  if (
    typeof notificationId !== "string" ||
    notificationId.length === 0 ||
    receiptedNotificationIds.has(notificationId) ||
    useSessionStore.getState().accessToken === null
  ) {
    return;
  }
  receiptedNotificationIds.add(notificationId);
  apiClient
    .POST("/auth/notifications/{notificationId}/delivered", {
      params: { path: { notificationId } },
    })
    .catch(() => {
      // The next arrival or tap of the same push may try again.
      receiptedNotificationIds.delete(notificationId);
    });
}

/** The last tap delivered: a cold-start tap is reported twice by the OS layer. */
let lastDeliveredIdentifier: string | null = null;

/** A tapped push: routed by `data.type`, with `data.deepLink` as the fallback. */
function deliverPushTap(response: Notifications.NotificationResponse): void {
  const identifier = response.notification.request.identifier;
  if (identifier === lastDeliveredIdentifier) {
    return;
  }
  lastDeliveredIdentifier = identifier;
  const { notificationType, data } = readPushData(response.notification);
  // A cold start is still `booting` here; the target waits for the gate,
  // which shows sign-in when there is no session.
  if (
    useSessionStore.getState().status !== "booting" &&
    isPushForAnotherAccount(data)
  ) {
    return;
  }
  analytics.track("lnd_push_opened", { type: notificationType });
  const typedTarget = targetFromNotification(notificationType, data);
  const linkedTarget =
    typedTarget.route === "Notifications" && typeof data.deepLink === "string"
      ? targetFromLink(data.deepLink)
      : null;
  deliverLandlordTarget(linkedTarget ?? typedTarget);
}

// While the app is open the OS banner is replaced by the in-app one; the
// notification still lands in the phone's notification list.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Push handling (TICKETS LND-112, SYSTEM_DESIGN section 9). A push tapped
 * in the notification shade opens its route above the tab root, also from
 * a cold start (the target waits for the gate). A push that arrives while
 * the app is open shows an in-app banner and refetches what the event can
 * have changed, without navigating. Every push that arrives or is tapped
 * is receipted with the platform. Mounted once, under the toast provider.
 */
export function usePushHandling(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const showToast = useToast();

  useEffect(() => {
    // The push that started the app.
    void Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse !== null) {
          reportPushDelivered(
            apiClient,
            readPushData(lastResponse.notification).data,
          );
          deliverPushTap(lastResponse);
          Notifications.clearLastNotificationResponse();
        }
      })
      .catch(() => undefined);

    // A push that arrived while the app was not running is receipted when
    // it is tapped; one that arrives while it runs, on arrival.
    const tapSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        reportPushDelivered(
          apiClient,
          readPushData(response.notification).data,
        );
        deliverPushTap(response);
      });

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const { notificationType, data } = readPushData(notification);
        reportPushDelivered(apiClient, data);
        if (isPushForAnotherAccount(data)) {
          return;
        }
        if (notificationType === "NEW_DEVICE_SIGNIN") {
          const deviceLabel =
            typeof data.deviceLabel === "string" ? data.deviceLabel : "";
          showToast(
            deviceLabel
              ? copy.push.newDeviceSignIn(deviceLabel)
              : copy.push.newDeviceSignInNoLabel,
          );
          return;
        }
        const bannerText =
          notification.request.content.title ??
          notification.request.content.body;
        if (bannerText) {
          showToast(bannerText);
        }
        const landlordContext = resolveLandlordContext(
          useSessionStore.getState().memberships,
        );
        if (landlordContext !== null) {
          void afterPushReceived(
            queryClient,
            landlordContext.landlordProfileId,
            notificationType,
          );
        }
      },
    );

    return () => {
      tapSubscription.remove();
      receivedSubscription.remove();
    };
  }, [apiClient, queryClient, showToast]);
}
