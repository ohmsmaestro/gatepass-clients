import { useApiClient } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import * as WebBrowser from "expo-web-browser";
import { copy } from "../../../copy/en";
import { openShareSheet } from "../../../lib/externalLinks";
import { type Receipt, fetchFileUrl } from "../api/paymentsApi";
import { receiptShareMessage } from "../model/receiptView";

/**
 * "Share" and "PDF" of a receipt (38, 41).
 *
 * - Share opens the system share sheet with the receipt's words and its
 *   public check link (`verifyUrl`), which shows the same receipt to
 *   anyone.
 * - PDF asks for a short-lived link to the stored file
 *   (`GET /tenant/files/{pdfFileId}`) and opens it in the in-app browser,
 *   from where it can be saved or sent on.
 *
 * Attaching the PDF itself to the share sheet needs the file on the
 * phone first (expo-file-system), which the app does not carry yet.
 */
export function useReceiptActions(receipt: Receipt | undefined) {
  const apiClient = useApiClient();
  const showToast = useToast();

  const openPdf = useMutation({
    async mutationFn(pdfFileId: string) {
      const fileUrl = await fetchFileUrl(apiClient, pdfFileId);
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
        openPdf.mutate(receipt.pdfFileId);
      }
    },
    isOpeningPdf: openPdf.isPending,
  };
}
