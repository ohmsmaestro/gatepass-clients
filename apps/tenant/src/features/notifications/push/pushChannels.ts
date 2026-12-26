import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { environment } from "../../../app/env";
import { copy } from "../../../copy/en";

/**
 * Android notification channels (tenant SYSTEM_DESIGN 9.2). The user can
 * switch each one off in the OS settings; `gate-requests` is the one the
 * walk-in request arrives on, so Home warns when it is off.
 */
export const PUSH_CHANNELS = {
  gateRequests: "gate-requests",
  gateActivity: "gate-activity",
  money: "money",
  estate: "estate",
  security: "security",
  support: "support",
} as const;

/**
 * The sound of a walk-in request (TEN-113): the file the
 * `expo-notifications` plugin bundles (app.config.ts), named without its
 * folder. A build without the file plays the default sound. Android
 * fixes a channel's sound when the channel is first created: a phone that
 * already has `gate-requests` keeps its sound until the app is reinstalled.
 */
export const GATE_REQUEST_SOUND = environment.hasGateRequestSound
  ? "gate_request.wav"
  : "default";

/**
 * The same for the Android channel, which takes a bundled file or nothing:
 * left out, the channel plays the phone's default sound ("default" is not
 * a file and is reported as a missing custom sound).
 */
const GATE_REQUEST_CHANNEL_SOUND = environment.hasGateRequestSound
  ? { sound: GATE_REQUEST_SOUND }
  : {};

export type PushChannelId = (typeof PUSH_CHANNELS)[keyof typeof PUSH_CHANNELS];

/** The category of the walk-in request and its two lock-screen actions. */
export const WALK_IN_CATEGORY = "WALKIN";
export const WALK_IN_ACTIONS = {
  decline: "DECLINE",
  allow: "ALLOW",
} as const;

let setUpInProgress: Promise<void> | null = null;

async function setUp(): Promise<void> {
  if (Platform.OS === "android") {
    const channelCopy = copy.notifications.push.channels;
    await Notifications.setNotificationChannelAsync(
      PUSH_CHANNELS.gateRequests,
      {
        name: channelCopy.gateRequests,
        importance: Notifications.AndroidImportance.MAX,
        // The request is readable and answerable on the lock screen.
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PUBLIC,
        ...GATE_REQUEST_CHANNEL_SOUND,
        enableVibrate: true,
        bypassDnd: false,
      },
    );
    await Notifications.setNotificationChannelAsync(
      PUSH_CHANNELS.gateActivity,
      {
        name: channelCopy.gateActivity,
        importance: Notifications.AndroidImportance.DEFAULT,
      },
    );
    await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.money, {
      name: channelCopy.money,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.estate, {
      name: channelCopy.estate,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.security, {
      name: channelCopy.security,
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync(PUSH_CHANNELS.support, {
      name: channelCopy.support,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  // "Decline" and "Let in" run without opening the app and without the PIN.
  await Notifications.setNotificationCategoryAsync(WALK_IN_CATEGORY, [
    {
      identifier: WALK_IN_ACTIONS.decline,
      buttonTitle: copy.notifications.push.walkIn.decline,
      options: {
        opensAppToForeground: false,
        isAuthenticationRequired: false,
        isDestructive: true,
      },
    },
    {
      identifier: WALK_IN_ACTIONS.allow,
      buttonTitle: copy.notifications.push.walkIn.letIn,
      options: {
        opensAppToForeground: false,
        isAuthenticationRequired: false,
      },
    },
  ]);
}

/**
 * Creates the channels and the `WALKIN` category. Safe to call on every
 * start (the OS keeps what exists); runs once per launch and never throws.
 */
export function setUpPushChannelsAndCategories(): Promise<void> {
  setUpInProgress ??= setUp().catch(() => {
    // Tried again on the next launch; pushes still arrive on the default channel.
    setUpInProgress = null;
  });
  return setUpInProgress;
}
