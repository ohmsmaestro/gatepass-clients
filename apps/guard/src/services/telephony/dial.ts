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
