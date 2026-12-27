import type { GatepassApiClient } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import { File } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";
import { copy } from "../../../copy/en";
import { analytics } from "../../../lib/analytics";
import { openShareSheet } from "../../../lib/externalLinks";
import { receiptPdfFile } from "../../../lib/receiptFiles";
import {
  type Receipt,
  fetchFileUrl,
  fetchReceipt,
} from "../api/paymentsApi";
import { receiptShareMessage } from "../model/receiptView";

/** Ask the platform for the receipt's PDF link: fresh, because the link is short-lived. */
async function readPdfUrl(
  apiClient: GatepassApiClient,
  shownReceipt: Receipt,
): Promise<string> {
  const freshReceipt = await fetchReceipt(apiClient, shownReceipt.reference);
  const fileUrl =
    freshReceipt.pdfUrl ??
    (await fetchFileUrl(apiClient, freshReceipt.pdfFileId));
  if (!fileUrl) {
    throw new Error("The receipt has no PDF yet.");
  }
  return fileUrl;
}

/**
 * "Share" and "PDF" of a receipt (38, 41; TEN-174, TEN-180).
 *
 * - Share downloads the PDF (`pdfFileId`) to the phone's cache folder as
 *   `gatepass-receipt-{reference}.pdf` and opens the system share sheet
 *   with the file attached. The file is deleted with the rest of the
 *   account's data on sign-out (`lib/receiptFiles.ts`). When the PDF cannot be fetched (no internet,
 *   not ready yet) or the phone cannot share files, the receipt's words
 *   and its public check link (`verifyUrl`) are shared instead.
 * - PDF reads the receipt again for its short-lived download link
 *   (`pdfUrl`; the one on a receipt read earlier has expired) and opens it
 *   in the in-app browser, from where it can be saved or sent on. While
 *   the answer has no link, the stored file is asked for instead
 *   (`GET /tenant/files/{pdfFileId}`).
 */
export function useReceiptActions(receipt: Receipt | undefined) {
  const apiClient = useApiClient();
  const showToast = useToast();

  const openPdf = useMutation({
    async mutationFn(shownReceipt: Receipt) {
      await WebBrowser.openBrowserAsync(
        await readPdfUrl(apiClient, shownReceipt),
      );
    },
    onSuccess() {
      analytics.track("receipt_shared", { action: "pdf" });
    },
    onError() {
      showToast(copy.payments.receipt.pdfFailed);
    },
  });

  const sharePdf = useMutation({
    async mutationFn(shownReceipt: Receipt) {
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error("This phone cannot share files.");
      }
      const pdfFile = receiptPdfFile(shownReceipt.reference);
      // `idempotent`: a copy from an earlier share is written over.
      await File.downloadFileAsync(
        await readPdfUrl(apiClient, shownReceipt),
        pdfFile,
        { idempotent: true },
      );
      await Sharing.shareAsync(pdfFile.uri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
        dialogTitle: copy.payments.success.shareReceipt,
      });
    },
    onSuccess() {
      analytics.track("receipt_shared", { action: "share" });
    },
    onError(_error, shownReceipt) {
      // Without the PDF: the words and the public check link.
      void openShareSheet(receiptShareMessage(shownReceipt)).then(
        (wasShown) => {
          if (wasShown) {
            analytics.track("receipt_shared", { action: "share" });
          } else {
            showToast(copy.payments.receipt.shareFailed);
          }
        },
      );
    },
  });

  return {
    share: () => {
      if (receipt !== undefined && !sharePdf.isPending) {
        sharePdf.mutate(receipt);
      }
    },
    isSharing: sharePdf.isPending,
    openPdf: () => {
      if (receipt !== undefined) {
        openPdf.mutate(receipt);
      }
    },
    isOpeningPdf: openPdf.isPending,
  };
}
