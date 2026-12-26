import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { afterOffAppAnswered } from "../../../data/invalidate";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useCan } from "../../../lib/access";
import {
  confirmOffAppPayment,
  fetchFileUrl,
  fetchOffAppPayment,
  fetchOffAppPaymentsAwaiting,
  fetchRentOptions,
} from "../api/disputesApi";

/**
 * Payments the landlord recorded that wait for an answer:
 * `GET /tenant/off-app-payments?status=AWAITING_TENANT`. Owner only: a
 * household member never sees the home's money.
 */
export function useOffAppPaymentsAwaiting() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const canPay = useCan("payments.make");
  return useQuery({
    queryKey: queryKeys.offAppPaymentsAwaiting(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && canPay,
    staleTime: staleTimes.offAppPayments,
    retry: false,
    queryFn: () => fetchOffAppPaymentsAwaiting(apiClient),
  });
}

/** One landlord-recorded payment (44): `GET /tenant/off-app-payments/{id}`. */
export function useOffAppPayment(offAppPaymentId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.offAppPayment(
      activeTenancyId ?? "",
      offAppPaymentId ?? "",
    ),
    enabled: activeTenancyId !== null && offAppPaymentId !== undefined,
    staleTime: staleTimes.offAppPayments,
    queryFn: () => fetchOffAppPayment(apiClient, offAppPaymentId ?? ""),
  });
}

/**
 * "Yes, I paid this": `POST /tenant/off-app-payments/{id}/confirm`, then
 * the ledger, the bills and Home are read again. Throws
 * `OFFAPP_ALREADY_ANSWERED` as `AppError`.
 */
export function useConfirmOffAppPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (offAppPaymentId: string) =>
      confirmOffAppPayment(apiClient, offAppPaymentId),
    onSuccess() {
      analytics.track("offapp_payment_answered", { answer: "confirmed" });
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterOffAppAnswered(queryClient, tenancyId);
      }
    },
  });
}

/**
 * The address of a stored photo (the landlord's receipt photo on 44):
 * `GET /tenant/files/{id}`. The address is short-lived, so it is read
 * again each time the screen opens.
 */
export function useFileUrl(fileId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.file(activeTenancyId ?? "", fileId ?? ""),
    enabled: activeTenancyId !== null && fileId !== undefined,
    staleTime: 0,
    queryFn: () => fetchFileUrl(apiClient, fileId ?? ""),
  });
}

/**
 * What is still due on the rent, for "Balance for 2027" and "Next
 * instalment" on 45: `GET /tenant/rent`. A failed read only hides the
 * rows.
 */
export function useRentAfterConfirmation() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: [
      ...queryKeys.rentOptions(activeTenancyId ?? ""),
      "after-confirmation",
    ],
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.rentOptions,
    retry: false,
    queryFn: () => fetchRentOptions(apiClient),
  });
}
