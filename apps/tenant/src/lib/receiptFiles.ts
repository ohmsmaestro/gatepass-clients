import { addStorageWipeHandler } from "@gatepass/mobile-shell";
import { Directory, File, Paths } from "expo-file-system";

/**
 * The receipt PDFs that "Share" downloads (38, 41) sit in the phone's
 * cache folder under this name, so the wipe on sign-out can find them
 * (TEN-106, TEN-217).
 */
const RECEIPT_FILE_PREFIX = "gatepass-receipt-";
const RECEIPT_FILE_SUFFIX = ".pdf";

/** Where the PDF of one receipt is downloaded to before it is shared. */
export function receiptPdfFile(reference: string): File {
  return new File(
    Paths.cache,
    `${RECEIPT_FILE_PREFIX}${reference}${RECEIPT_FILE_SUFFIX}`,
  );
}

/**
 * Deletes every receipt PDF left in the cache folder. A receipt names the
 * payer, the home and the amount, so none may outlive the session that
 * downloaded it. A file that cannot be deleted is skipped: the others
 * still go, and the system empties the cache folder when space runs low.
 */
export function deleteCachedReceiptPdfs(): void {
  let cachedEntries: (Directory | File)[];
  try {
    cachedEntries = new Directory(Paths.cache).list();
  } catch {
    return;
  }
  for (const cachedEntry of cachedEntries) {
    if (
      cachedEntry instanceof File &&
      cachedEntry.name.startsWith(RECEIPT_FILE_PREFIX) &&
      cachedEntry.name.endsWith(RECEIPT_FILE_SUFFIX)
    ) {
      try {
        cachedEntry.delete();
      } catch {
        // Already gone, or held open by the share sheet.
      }
    }
  }
}

/**
 * Every wipe of the account's data on this phone deletes the receipt PDFs
 * too: a sign-out, and also a session the platform ended (remote sign-out,
 * a refused refresh, account deletion). Call once at app start.
 */
export function deleteCachedReceiptPdfsOnWipe(): void {
  addStorageWipeHandler(deleteCachedReceiptPdfs);
}
