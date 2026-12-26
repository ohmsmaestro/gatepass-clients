import { useApiClient } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { copy } from "../../../copy/en";
import { openShareSheet } from "../../../lib/externalLinks";
import {
  type Receipt,
  fetchFileUrl,
  fetchReceipt,
} from "../api/paymentsApi";
import { receiptShareMessage } from "../model/receiptView";

/**
 * "Share" and "PDF" of a receipt (38, 41).
 *
 * - Share opens the system share sheet with the receipt's words and its
 *   public check link (`verifyUrl`), which shows the same receipt to
 *   anyone.
 * - PDF reads the receipt again for its short-lived download link
 *   (`pdfUrl`; the one on a receipt read earlier has expired) and opens it
 *   in the in-app browser, from where it can be saved or sent on. While
 *   the answer has no link, the stored file is asked for instead
 *   (`GET /tenant/files/{pdfFileId}`).
 *
 * Attaching the PDF itself to the share sheet needs the file on the
 * phone first (expo-file-system), which the app does not carry yet.
 */
export function useReceiptActions(receipt: Receipt | undefined) {
  const apiClient = useApiClient();
  const showToast = useToast();

  const openPdf = useMutation({
    async mutationFn(shownReceipt: Receipt) {
      const freshReceipt = await fetchReceipt(
        apiClient,
        shownReceipt.reference,
      );
      const fileUrl =
        freshReceipt.pdfUrl ??
        (await fetchFileUrl(apiClient, freshReceipt.pdfFileId));
      if (!fileUrl) {
        throw new Error("The receipt has no PDF yet.");
      }
      await WebBrowser.openBrowserAsync(fileUrl);
    },
    onError() {
      showToast(copy.payments.receipt.pdfFailed);
    },
  });

  function share() {
    if (receipt === undefined) {
      return;
    }
    void openShareSheet(receiptShareMessage(receipt)).then((wasShown) => {
      if (!wasShown) {
        showToast(copy.payments.receipt.shareFailed);
      }
    });
  }

  return {
    share,
    openPdf: () => {
      if (receipt !== undefined) {
        openPdf.mutate(receipt);
      }
    },
    isOpeningPdf: openPdf.isPending,
  };
}
