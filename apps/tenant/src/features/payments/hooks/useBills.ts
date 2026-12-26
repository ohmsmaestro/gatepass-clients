import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { toAppError } from "../../../lib/errors";
import {
  fetchBills,
  fetchRentOptions,
  fetchUssdBanks,
  fetchWallet,
} from "../api/paymentsApi";

const NOT_FOUND_STATUS = 404;

/**
 * Runs a read and answers `null` when the platform says there is nothing
 * for this home (`404 NOT_FOUND`, for example a home without billing):
 * the screen then draws its empty state instead of an error. Every other
 * refusal is thrown.
 */
export async function nullWhenMissing<Answer>(
  read: () => Promise<Answer>,
): Promise<Answer | null> {
  try {
    return await read();
  } catch (thrownValue) {
    if (toAppError(thrownValue).status === NOT_FOUND_STATUS) {
      return null;
    }
    throw thrownValue;
  }
}

/**
 * The bills of the active home: `GET /tenant/bills`. Read by the bills hub
 * (34) and the multi-bill checkout (35). `null` when there is no billing
 * yet.
 */
export function useBills(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.bills(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.bills,
    queryFn: () => nullWhenMissing(() => fetchBills(apiClient)),
  });
}

/**
 * What the checkout offers: plans, the service charge, the ways to pay and
 * the payee: `GET /tenant/rent`, always fresh. Owner only. `null` when
 * there is no billing yet.
 */
export function useRentOptions(options?: {
  isEnabled?: boolean;
  /**
   * The total about to be paid, before the method's fee: the platform then
   * judges the ways to pay against it (`?amountKobo=`). Kept under its own
   * key below the plain answer, so one invalidation refreshes both.
   */
  amountKobo?: number;
}) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const amountKobo = options?.amountKobo;
  const baseKey = queryKeys.rentOptions(activeTenancyId ?? "");
  return useQuery({
    queryKey:
      amountKobo === undefined ? baseKey : [...baseKey, { amountKobo }],
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.rentOptions,
    queryFn: () =>
      nullWhenMissing(() => fetchRentOptions(apiClient, amountKobo)),
  });
}

/** The banks of the USSD bank picker: `GET /tenant/banks?ussd=true`. Empty when there is no list. */
export function useUssdBanks(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.ussdBanks(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.banks,
    queryFn: async () =>
      (await nullWhenMissing(() => fetchUssdBanks(apiClient))) ?? [],
  });
}

/**
 * The wallet of the active home: `GET /tenant/wallet`, the same cache
 * entry the account-deletion screen reads. Its balance decides whether
 * the wallet can pay for electricity.
 */
export function useWallet() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.wallet(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.wallet,
    queryFn: () => fetchWallet(apiClient),
  });
}
