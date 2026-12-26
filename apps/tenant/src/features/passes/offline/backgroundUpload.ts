import { createGatepassApiClient } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { AppState } from "react-native";
import { environment } from "../../../app/env";
import { CLIENT_NAME, refreshAccessToken } from "../../../app/session";
import { copy } from "../../../copy/en";
import { showLocalNotification } from "../../../lib/localNotifications";
import {
  loadOfflinePasses,
  rejectedPassSentence,
  syncOfflinePasses,
  useOfflinePassStore,
} from "./offlinePassCreation";

/**
 * The offline pass queue, uploaded while the app is closed (TEN-153):
 * a pass signed without internet reaches the platform when the OS next
 * gives the app background time with a connection, without the user
 * opening Gatepass again.
 *
 * `expo-background-task` runs it through WorkManager on Android and
 * BGTaskScheduler on iOS. The OS decides when (never sooner than the
 * interval below, often much later, and not at all after a force-quit on
 * iOS), so this is a help on top of the upload at reconnect, never the
 * only way. Nothing here needs React: the task is defined when `index.ts`
 * is evaluated, also in a process the OS started for the task alone.
 */
export const OFFLINE_PASS_UPLOAD_TASK = "offline-pass-upload";

/** The shortest wait the OS is asked for, in minutes (its own minimum is 15). */
const MINIMUM_INTERVAL_MINUTES = 15;
const UPLOAD_TIMEOUT_MILLISECONDS = 20_000;

/** The stored session, made usable in a process that never drew a screen. */
async function restoreSession(): Promise<boolean> {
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

/**
 * Uploads the waiting passes of every home that has some. Throws when an
 * upload failed for a reason worth another run (no connection, platform
 * down).
 */
async function uploadWaitingPasses(): Promise<void> {
  await loadOfflinePasses();
  const waitingTenancyIds = [
    ...new Set(
      useOfflinePassStore
        .getState()
        .items.filter((item) => item.state === "WAITING")
        .map((item) => item.tenancyId),
    ),
  ];
  if (waitingTenancyIds.length === 0 || !(await restoreSession())) {
    return;
  }
  const backgroundClient = createGatepassApiClient({
    baseUrl: environment.apiUrl,
    getAccessToken: () => useSessionStore.getState().accessToken,
    refreshAccessToken,
    getDefaultHeaders: () => ({ "X-Client": CLIENT_NAME }),
    requestTimeoutMilliseconds: UPLOAD_TIMEOUT_MILLISECONDS,
  });
  for (const tenancyId of waitingTenancyIds) {
    const outcome = await syncOfflinePasses(backgroundClient, tenancyId);
    for (const rejectedPass of outcome.rejected) {
      await showLocalNotification(
        copy.passes.offline.rejectedNotificationTitle,
        rejectedPassSentence(rejectedPass),
      );
    }
  }
}

TaskManager.defineTask(OFFLINE_PASS_UPLOAD_TASK, async () => {
  // With the app open the signed-in stack uploads the queue itself.
  if (AppState.currentState === "active") {
    return BackgroundTask.BackgroundTaskResult.Success;
  }
  try {
    await uploadWaitingPasses();
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    // Still waiting: the next run, or the next time the app opens, tries again.
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/**
 * Asks the OS to run the upload task from time to time. The registration
 * is kept by the OS across launches; asking again is harmless. Never
 * throws: where background tasks are restricted (simulator, low-power
 * settings) the queue is still uploaded when the app is next opened.
 */
export async function registerOfflinePassBackgroundUpload(): Promise<void> {
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) {
      return;
    }
    if (await TaskManager.isTaskRegisteredAsync(OFFLINE_PASS_UPLOAD_TASK)) {
      return;
    }
    await BackgroundTask.registerTaskAsync(OFFLINE_PASS_UPLOAD_TASK, {
      minimumInterval: MINIMUM_INTERVAL_MINUTES,
    });
  } catch {
    // Background upload is a help, not a requirement.
  }
}
