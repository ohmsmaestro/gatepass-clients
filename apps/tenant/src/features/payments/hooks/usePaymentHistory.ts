import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  useSavedMoneyRecordsStore,
  useSavedReceipt,
} from "../../../state/savedMoneyRecords";
import {
  type PaymentHistoryKind,
  fetchPaymentHistory,
  fetchReceipt,
} from "../api/paymentsApi";
import { nullWhenMissing } from "./useBills";

/**
 * The payments of the active home, newest first, a page at a time:
 * `GET /tenant/payment-history?kind=`. The first page also carries the
 * year's summary and the on-time count. A page is `null` when there is no
 * history at that address yet.
 */
export function usePaymentHistory(
  kind: PaymentHistoryKind | undefined,
  options?: { isEnabled?: boolean },
) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useInfiniteQuery({
    queryKey: queryKeys.paymentHistory(activeTenancyId ?? "", kind ?? "ALL"),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.paymentHistory,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      nullWhenMissing(() => fetchPaymentHistory(apiClient, kind, pageParam)),
    getNextPageParam: (lastPage) => lastPage?.nextCursor ?? undefined,
  });
}

/**
 * One receipt: `GET /tenant/receipts/{reference}`. Receipts do not change,
 * so a fetched one is good for a day; each is also saved on the phone and
 * shown from there when it cannot be read (offline).
 */
export function useReceipt(reference: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const savedReceipt = useSavedReceipt(reference ?? "");
  const receiptQuery = useQuery({
    queryKey: queryKeys.receipt(activeTenancyId ?? "", reference ?? ""),
    enabled: activeTenancyId !== null && reference !== undefined,
    staleTime: staleTimes.receipt,
    queryFn: () => fetchReceipt(apiClient, reference ?? ""),
  });

  const fetchedReceipt = receiptQuery.data;
  useEffect(() => {
    if (fetchedReceipt !== undefined && activeTenancyId !== null) {
      useSavedMoneyRecordsStore
        .getState()
        .saveReceipt(activeTenancyId, fetchedReceipt);
    }
  }, [activeTenancyId, fetchedReceipt]);

  return {
    ...receiptQuery,
    /** The fetched receipt, or the copy on the phone until (or unless) it arrives. */
    data: fetchedReceipt ?? savedReceipt?.receipt,
    /** The receipt on screen comes from the phone, not from the platform just now. */
    isSavedCopy: fetchedReceipt === undefined && savedReceipt !== undefined,
    savedAt: savedReceipt?.savedAt,
  };
}
