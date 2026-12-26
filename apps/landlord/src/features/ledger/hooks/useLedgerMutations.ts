import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { afterOffAppPaymentChanged } from "../../../shared/api/invalidate";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { shareDownloadedFile } from "../../../shared/exports/shareFile";
import { analytics } from "../../../shared/analytics/analytics";
import { currentLandlordRole } from "../../../shared/analytics/analytics";

interface RecordOffAppPaymentInput {
  offAppPayment: Schema<"LandlordRecordOffAppPaymentRequest">;
  /** From `useSubmissionKey`: the same for every retry of the same form. */
  idempotencyKey: string;
}

/**
 * `POST /landlord/off-app-payments` with `Idempotency-Key`: records money
 * received outside the app; the tenant is asked to confirm it. Throws
 * `OFFAPP_EXCEEDS_BALANCE` and `IDEMPOTENCY_KEY_REUSED`.
 */
export function useRecordOffAppPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      offAppPayment,
      idempotencyKey,
    }: RecordOffAppPaymentInput) => {
      const { data: recordedPayment } = await apiClient.POST(
        "/landlord/off-app-payments",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "Idempotency-Key": idempotencyKey,
            },
          },
          body: offAppPayment,
        },
      );
      if (!recordedPayment) {
        throw new Error("The off-app payment answer was empty.");
      }
      return recordedPayment;
    },
    onSuccess(_recordedPayment, { offAppPayment }) {
      analytics.track("lnd_offapp_recorded", {
        method: offAppPayment.method,
        has_proof: offAppPayment.proofFileId !== undefined,
        by_role: currentLandlordRole(),
      });
      if (landlordProfileId !== null) {
        void afterOffAppPaymentChanged(queryClient, landlordProfileId);
      }
    },
  });
}

/**
 * `DELETE /landlord/off-app-payments/{id}`: withdraws a record the tenant
 * has not answered. Throws `OFFAPP_ALREADY_ANSWERED` once they have.
 */
export function useWithdrawOffAppPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (offAppPaymentId: string) => {
      await apiClient.DELETE("/landlord/off-app-payments/{id}", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: offAppPaymentId },
        },
      });
    },
    onSettled() {
      // Also after a failure: `OFFAPP_ALREADY_ANSWERED` means the ledger
      // row and the waiting card are out of date.
      if (landlordProfileId !== null) {
        void afterOffAppPaymentChanged(queryClient, landlordProfileId);
      }
    },
  });
}

/** A stored file by its id, or the short-lived link the platform already sent. */
export type StoredFileSource = ({ fileId: string } | { url: string }) & {
  /** File name without extension, used when the platform sent none. */
  fallbackName: string;
  /** A text summary to send with the file ("Share" on 129). */
  message?: string;
  title?: string;
};

/**
 * Downloads a stored PDF (the receipt of 129) and opens the share sheet
 * with it: from the link the receipt carries (`pdfUrl`), otherwise from
 * the one `GET /landlord/files/{id}` gives. A link is never kept.
 */
export function useOpenStoredFile() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (storedFile: StoredFileSource) => {
      const share = (url: string) =>
        shareDownloadedFile({
          url,
          format: "PDF",
          fallbackName: storedFile.fallbackName,
          message: storedFile.message,
          title: storedFile.title,
        });
      if ("url" in storedFile) {
        await share(storedFile.url);
        return;
      }
      const { data: fileDownload } = await apiClient.GET(
        "/landlord/files/{id}",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: storedFile.fileId },
          },
        },
      );
      if (!fileDownload) {
        throw new Error("The file answer was empty.");
      }
      await share(fileDownload.url);
    },
  });
}
