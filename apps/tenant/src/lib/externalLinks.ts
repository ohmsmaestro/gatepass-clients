import { Linking, Share } from "react-native";

const WHATSAPP_SEND_URL = "https://wa.me/";

/**
 * Opens WhatsApp with a message ready to send, addressed to `phone` (E.164)
 * when given. Falls back to the system share sheet when WhatsApp cannot be
 * opened. Resolves `false` when neither could be shown.
 */
export async function sendWhatsAppMessage(
  message: string,
  phone?: string,
): Promise<boolean> {
  const recipient = phone ? phone.replace(/\D/g, "") : "";
  const whatsAppUrl = `${WHATSAPP_SEND_URL}${recipient}?text=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(whatsAppUrl);
    return true;
  } catch {
    try {
      await Share.share({ message });
      return true;
    } catch {
      return false;
    }
  }
}

/** Opens another installed app by its link. Resolves `false` when it is not installed. */
export async function openInstalledApp(appUrl: string): Promise<boolean> {
  try {
    await Linking.openURL(appUrl);
    return true;
  } catch {
    return false;
  }
}
