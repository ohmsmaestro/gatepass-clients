import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { AppState } from "react-native";
import { isLinkTargetOpen } from "../../../app/navigation/deepLinks";
import {
  afterNotificationsChanged,
  afterWalkInAnswered,
} from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import { setGateAccessListener } from "../../../data/realtimeActions";
import { usePushRegistrar } from "@gatepass/mobile-shell/native";
import { noteGateAccess } from "../../passes/shared";
import { handleNotificationResponse } from "./backgroundHandlers";
import { useForegroundPushStore } from "./foregroundPush";
import { setUpPushChannelsAndCategories } from "./pushChannels";
import { watchPushTokenRotation } from "./pushRegistration";
import { applyPushCacheEffect, pushLink, readPushData } from "./pushRouter";
import {
  WALK_IN_RESULT_TYPE,
  dismissWalkInNotifications,
  presentWalkInRequest,
  setWalkInDecisionListener,
} from "./walkInNotification";

/** Pushes after which the request's own notification leaves the tray. */
const WALK_IN_CLOSING_TYPES: ReadonlySet<string> = new Set([
  "WALKIN_RECAP",
  "WALKIN_EXPIRED",
]);

/**
 * Everything the signed-in app does about push (TEN-113), mounted once by
 * AppStack:
 *
 * - creates the channels and the walk-in category;
 * - registers the device token on every launch when notifications are
 *   allowed, and again when the OS replaces it; never prompts (12 does);
 * - on a push in the foreground: marks stale what it changed and shows the
 *   in-app banner, unless the screen it is about is already open;
 * - opens the notification the app was started from.
 */
export function usePushHandling(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const pushRegistrar = usePushRegistrar();

  useEffect(() => {
    void setUpPushChannelsAndCategories();
  }, []);

  useEffect(() => {
    let isCurrent = true;
    const registerWhenAllowed = () => {
      void pushRegistrar
        .readPermissionStatus()
        .then((permissionStatus) =>
          permissionStatus === "granted" && isCurrent
            ? pushRegistrar.register()
            : undefined,
        )
        .catch(() => undefined);
    };
    registerWhenAllowed();
    // Back from the OS settings, where the user may have allowed them.
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        if (appState === "active") {
          registerWhenAllowed();
        }
      },
    );
    const stopWatchingRotation = watchPushTokenRotation(apiClient);
    return () => {
      isCurrent = false;
      appStateSubscription.remove();
      stopWatchingRotation();
    };
  }, [apiClient, pushRegistrar]);

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        const { content } = notification.request;
        const pushData = readPushData(content.data);
        if (pushData === null || pushData.type === WALK_IN_RESULT_TYPE) {
          return;
        }
        const { activeTenancyId } = useSessionStore.getState();
        applyPushCacheEffect(queryClient, activeTenancyId, pushData);
        const accessTenancyId = pushData.tenancyId ?? activeTenancyId;
        if (
          accessTenancyId !== null &&
          (pushData.type === "ACCESS_PAUSED" ||
            pushData.type === "ACCESS_RESUMED")
        ) {
          void noteGateAccess(
            accessTenancyId,
            pushData.type === "ACCESS_PAUSED",
          );
        }

        if (WALK_IN_CLOSING_TYPES.has(pushData.type) && pushData.id) {
          void dismissWalkInNotifications(pushData.id);
        }
        if (
          pushData.type === "WALKIN_REQUEST" &&
          content.title === null &&
          content.body === null
        ) {
          // A data-only request: this phone draws the notification itself.
          void presentWalkInRequest(pushData);
        }

        const link = pushLink(pushData);
        const title = content.title ?? "";
        if (
          AppState.currentState !== "active" ||
          title.length === 0 ||
          isLinkTargetOpen(link)
        ) {
          return;
        }
        useForegroundPushStore.getState().show({
          title,
          body: content.body ?? undefined,
          link,
          tenancyId: pushData.tenancyId,
        });
      },
    );

    // The live `access.updated` message says the same as the two pushes.
    setGateAccessListener((tenancyId, isAccessPaused) => {
      void noteGateAccess(tenancyId, isAccessPaused);
    });

    // An answer sent from the notification: Home and the request catch up.
    setWalkInDecisionListener((requestId, tenancyId) => {
      const affectedTenancyId =
        tenancyId ?? useSessionStore.getState().activeTenancyId;
      if (affectedTenancyId !== null) {
        void afterWalkInAnswered(queryClient, affectedTenancyId);
        void queryClient.invalidateQueries({
          queryKey: queryKeys.walkInRequest(affectedTenancyId, requestId),
        });
        void afterNotificationsChanged(queryClient, affectedTenancyId);
      }
    });

    // The notification the app was started from (cold start). It is held
    // until the app is unlocked, then opened.
    void Notifications.getLastNotificationResponseAsync()
      .then((lastResponse) => {
        if (lastResponse !== null) {
          handleNotificationResponse(lastResponse);
          void Notifications.clearLastNotificationResponseAsync();
        }
      })
      .catch(() => undefined);

    return () => {
      receivedSubscription.remove();
      setGateAccessListener(null);
      setWalkInDecisionListener(null);
      useForegroundPushStore.getState().dismiss();
    };
  }, [queryClient]);
}
