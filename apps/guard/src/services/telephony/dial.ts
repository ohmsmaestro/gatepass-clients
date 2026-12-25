import { Linking } from "react-native";

/** Opens the system dialler with a number filled in. Resolves `false` when it cannot. */
export async function openDialler(phoneNumber: string): Promise<boolean> {
  const dialUrl = `tel:${phoneNumber.replace(/[^\d+]/g, "")}`;
  try {
    await Linking.openURL(dialUrl);
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens the dialler with a number followed by keyed digits: the voice
 * bridge's `{number},{deviceCode}{dialCode}#` (platform section 9.9). The
 * comma is a pause and `#` ends the code; `#` must be escaped in a `tel:`
 * link or the dialler drops it.
 */
export async function openDiallerWithDigits(
  dialString: string,
): Promise<boolean> {
  const cleanDialString = dialString.replace(/[^\d+,#*]/g, "");
  try {
    await Linking.openURL(`tel:${cleanDialString.replace(/#/g, "%23")}`);
    return true;
  } catch {
    return false;
  }
}
