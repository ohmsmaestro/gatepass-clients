import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Linking, Platform, Share } from "react-native";

/** The kinds of file the app hands to the share sheet. */
export type SharedFileFormat = "PDF" | "CSV";

const FILE_TYPES: Record<
  SharedFileFormat,
  { mimeType: string; uniformTypeIdentifier: string; extension: string }
> = {
  PDF: {
    mimeType: "application/pdf",
    uniformTypeIdentifier: "com.adobe.pdf",
    extension: "pdf",
  },
  CSV: {
    mimeType: "text/csv",
    uniformTypeIdentifier: "public.comma-separated-values-text",
    extension: "csv",
  },
};

/** Downloaded statements and receipts; the system may clear it at any time. */
const SHARED_FILES_FOLDER = "shared-files";

/**
 * Downloads a file from a short-lived link into the app's cache and
 * answers where it is on the phone. A link is never kept. Downloading
 * into the folder keeps the readable name the platform serves the file
 * with (for example `gatepass-ledger-2026-12-26.csv`); a file the
 * platform did not name with the right extension is renamed to
 * `fallbackName`, so the share sheet knows what it is.
 */
export async function downloadToCache(
  url: string,
  format: SharedFileFormat,
  fallbackName: string,
): Promise<string> {
  const folder = new Directory(Paths.cache, SHARED_FILES_FOLDER);
  if (!folder.exists) {
    folder.create({ intermediates: true, idempotent: true });
  }
  const downloadedFile = await File.downloadFileAsync(url, folder, {
    idempotent: true,
  });
  const { extension } = FILE_TYPES[format];
  if (downloadedFile.extension.toLowerCase() === `.${extension}`) {
    return downloadedFile.uri;
  }
  const namedFile = new File(folder, `${fallbackName}.${extension}`);
  if (namedFile.exists) {
    namedFile.delete();
  }
  await downloadedFile.move(namedFile);
  return namedFile.uri;
}

/**
 * Downloads a prepared file and opens the system share sheet with it
 * (TICKETS LND-184, LND-185): save, print, send or open in another app.
 * `message` goes with the file where the phone's share sheet can carry
 * both (iOS); on Android the sheet carries the file alone. Where there is
 * no share sheet at all, the link opens in the system viewer instead.
 *
 * Why Android sends no text with the file (TICKETS LND-185), checked
 * against the installed sources: one Android share intent would need both
 * `EXTRA_STREAM` (the file as a `content://` URL) and `EXTRA_TEXT`.
 * React Native's `Share` on Android (`ShareModule.kt`) builds a
 * `text/plain` intent from `title` and `message` only and ignores `url`,
 * so it cannot attach the file; `expo-sharing` (`SharingModule.kt`) sets
 * `EXTRA_STREAM` only and has no text option. Sending both needs a native
 * module of our own, which this build-only project cannot compile or
 * check, so the PDF is sent alone: it already carries every figure of the
 * summary.
 * Resolves when the sheet is closed; a closed sheet is not a failure.
 */
export async function shareDownloadedFile(options: {
  url: string;
  format: SharedFileFormat;
  /** File name without extension, used when the platform sent none. */
  fallbackName: string;
  /** A text summary to send with the file. */
  message?: string;
  /** The title of the share (the subject of an email). */
  title?: string;
}): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    await Linking.openURL(options.url);
    return;
  }
  const localUri = await downloadToCache(
    options.url,
    options.format,
    options.fallbackName,
  );
  const fileType = FILE_TYPES[options.format];
  if (Platform.OS === "ios" && options.message !== undefined) {
    await Share.share({
      title: options.title,
      message: options.message,
      url: localUri,
    });
    return;
  }
  await Sharing.shareAsync(localUri, {
    mimeType: fileType.mimeType,
    UTI: fileType.uniformTypeIdentifier,
  });
}
