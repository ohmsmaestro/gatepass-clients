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
