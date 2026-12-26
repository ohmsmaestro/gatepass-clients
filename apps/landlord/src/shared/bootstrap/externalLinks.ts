import { Linking } from "react-native";

/** Opens another installed app by its link. Resolves `false` when it is not installed. */
export async function openInstalledApp(appUrl: string): Promise<boolean> {
  try {
    await Linking.openURL(appUrl);
    return true;
  } catch {
    return false;
  }
}

/** How a hand-over to another app ended. */
export type AppHandOver =
  /** The app is on the phone and was opened. */
  | "opened"
  /** The app is not on the phone: its store page was opened instead. */
  | "store"
  /** Neither could be opened. */
  | "missing";

/**
 * Opens another app by its link, or its store page when the app is not on
 * the phone (two binaries, TICKETS LND-125).
 */
export async function openAppOrStorePage(
  appUrl: string,
  storeUrl: string,
): Promise<AppHandOver> {
  if (await openInstalledApp(appUrl)) {
    return "opened";
  }
  return (await openInstalledApp(storeUrl)) ? "store" : "missing";
}
