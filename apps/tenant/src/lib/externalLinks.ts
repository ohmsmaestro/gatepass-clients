import * as Clipboard from "expo-clipboard";
import { Linking, Platform, Share } from "react-native";

/**
 * The WhatsApp app link. `Linking.canOpenURL` can only answer for it
 * because app.config.ts declares the `whatsapp` scheme (iOS
 * `LSApplicationQueriesSchemes`, Android `<queries>`).
 */
const WHATSAPP_APP_URL = "whatsapp://send";
const WHATSAPP_WEB_URL = "https://wa.me/";

/** Where a message ended up. */
export type ShareOutcome = "whatsApp" | "sms" | "shareSheet" | "failed";

async function isWhatsAppInstalled(): Promise<boolean> {
  try {
    return await Linking.canOpenURL(WHATSAPP_APP_URL);
  } catch {
    return false;
  }
}

/** Opens the system share sheet with a message. Resolves `false` when it could not be shown. */
export async function openShareSheet(message: string): Promise<boolean> {
  try {
    await Share.share({ message });
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens WhatsApp with a message ready to send, addressed to `phone` (E.164)
 * when given. When WhatsApp is not installed, or cannot be opened, the
 * system share sheet is shown instead.
 */
export async function shareOnWhatsApp(
  message: string,
  phone?: string,
): Promise<ShareOutcome> {
  if (await isWhatsAppInstalled()) {
    const recipient = phone ? phone.replace(/\D/g, "") : "";
    const whatsAppUrl = `${WHATSAPP_WEB_URL}${recipient}?text=${encodeURIComponent(message)}`;
    try {
      await Linking.openURL(whatsAppUrl);
      return "whatsApp";
    } catch {
      // Falls through to the share sheet.
    }
  }
  return (await openShareSheet(message)) ? "shareSheet" : "failed";
}

/**
 * Opens WhatsApp with a message ready to send. Resolves `false` when
 * neither WhatsApp nor the share sheet could be shown.
 */
export async function sendWhatsAppMessage(
  message: string,
  phone?: string,
): Promise<boolean> {
  return (await shareOnWhatsApp(message, phone)) !== "failed";
}

/**
 * Opens the SMS composer with the message filled in and no recipient. When
 * the phone has no composer the system share sheet is shown instead.
 */
export async function shareBySms(message: string): Promise<ShareOutcome> {
  // iOS separates the body with `&`, Android with `?`.
  const separator = Platform.OS === "ios" ? "&" : "?";
  const smsUrl = `sms:${separator}body=${encodeURIComponent(message)}`;
  try {
    await Linking.openURL(smsUrl);
    return "sms";
  } catch {
    return (await openShareSheet(message)) ? "shareSheet" : "failed";
  }
}

/**
 * Puts text on the clipboard. Resolves `false` when the clipboard refused it.
 *
 * Everything the app copies is a gate code, an account number, an amount
 * or a power token, so the copy is flagged sensitive: Android 13+ then
 * keeps it out of the clipboard preview (SYSTEM_DESIGN section 12).
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    return await Clipboard.setStringAsync(text, {
      android: { isSensitive: true },
    });
  } catch {
    return false;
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
