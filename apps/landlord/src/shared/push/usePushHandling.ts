import { useSessionStore } from "@gatepass/mobile-shell";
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

/** `data.type`, `data.id`, `data.deepLink` of a push (platform §8.3). */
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
 * have changed, without navigating. Mounted once, under the toast provider.
 */
export function usePushHandling(): void {
  const queryClient = useQueryClient();
  const showToast = useToast();

  useEffect(() => {
    // The push that started the app.
    void Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse !== null) {
          deliverPushTap(lastResponse);
          Notifications.clearLastNotificationResponse();
        }
      })
      .catch(() => undefined);

    const tapSubscription =
      Notifications.addNotificationResponseReceivedListener(deliverPushTap);

    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const { notificationType, data } = readPushData(notification);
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
  }, [queryClient, showToast]);
}
