import { useApiClient } from "@gatepass/mobile-shell";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  EMPTY_LEDGER_PAGE,
  type LedgerFilter,
  type LedgerPage,
} from "../model/ledgerList";

/** `403 ACCESS_DENIED`: the role may not read this. */
function isAccessDenied(thrownValue: unknown): boolean {
  const error = toAppError(thrownValue);
  return error.status === 403 && error.code === "ACCESS_DENIED";
}

/** A missing resource: `404`, whatever code the answer carries. */
function isNotFound(thrownValue: unknown): boolean {
  const error = toAppError(thrownValue);
  return error.status === 404 || error.code === "NOT_FOUND";
}

interface LedgerOptions {
  /** Off for a role that sees no ledger at all: the request is never made. */
  isEnabled?: boolean;
  /**
   * "Recorded by you": only the off-app payments the caller recorded, for
   * a caretaker who records cash but does not see the ledger.
   */
  recordedByMe?: boolean;
}

/**
 * `GET /landlord/ledger?filter&recordedByMe&cursor`: the totals of the
 * entries the filter keeps and those entries, newest first, a page at a
 * time (128). Landlord, or a caretaker
 * who sees the ledger; a caretaker who only records cash asks for the
 * entries they recorded (`recordedByMe=true`). No `cycle` is sent: left
 * out, the platform answers the last twelve months, which is the list 128
 * draws (several months, newest first); with a cycle it would answer that
 * one month only.
 */
export function useLedger(
  filter: LedgerFilter,
  { isEnabled = true, recordedByMe = false }: LedgerOptions = {},
) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useInfiniteQuery({
    queryKey: queryKeys.ledger(
      landlordProfileId ?? "",
      recordedByMe ? { filter, recordedByMe } : { filter },
    ),
    enabled: isEnabled && landlordProfileId !== null,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<LedgerPage> => {
      try {
        const { data: ledgerPage } = await apiClient.GET("/landlord/ledger", {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: {
              filter,
              ...(recordedByMe ? { recordedByMe: true } : {}),
              ...(pageParam === null ? {} : { cursor: pageParam }),
            },
          },
        });
        if (!ledgerPage) {
          throw new Error("The ledger answer was empty.");
        }
        return ledgerPage;
      } catch (thrownValue) {
        // A 404 means there is no ledger to show yet (nothing recorded for
        // the profile): the designed empty ledger with a zero summary.
        // Every other failure is an error with a retry.
        if (isNotFound(thrownValue)) {
          return EMPTY_LEDGER_PAGE;
        }
        // The platform still refuses the ledger to a caretaker without
        // "See the ledger", also for their own records: "Recorded by you"
        // is then the empty list, as before the filter existed.
        if (recordedByMe && isAccessDenied(thrownValue)) {
          return EMPTY_LEDGER_PAGE;
        }
        throw thrownValue;
      }
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    // Another filter keeps the last answer on screen until its own
    // arrives. The totals of an answer are those of its own filter.
    placeholderData: keepPreviousData,
  });
}

interface LedgerCycleOptions {
  /** Off for a caretaker who does not see the ledger: the request is never made. */
  isEnabled: boolean;
}

/**
 * The key of the current collection cycle (`2026-12`), for "Shared with
 * your tenants · 2026/27". The ledger answer does not carry the cycle, so
 * it is read from `GET /landlord/dashboard`, sharing that screen's cached
 * answer.
 */
export function useLedgerCycle({
  isEnabled,
}: LedgerCycleOptions): string | null {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const cycleQuery = useQuery({
    queryKey: queryKeys.dashboard(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: dashboard } = await apiClient.GET("/landlord/dashboard", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!dashboard) {
        throw new Error("The dashboard answer was empty.");
      }
      return dashboard;
    },
    select: (dashboard) => dashboard.cycle,
  });
  return cycleQuery.data ?? null;
}

/**
 * `GET /landlord/receipts/{reference}`: one payment with its settlement
 * and timeline (129). Throws `NOT_FOUND` for a receipt that is gone.
 */
export function useReceipt(reference: string | null) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.receipt(landlordProfileId ?? "", reference ?? ""),
    enabled: landlordProfileId !== null && reference !== null,
    queryFn: async () => {
      const { data: receipt } = await apiClient.GET(
        "/landlord/receipts/{reference}",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { reference: reference ?? "" },
          },
        },
      );
      if (!receipt) {
        throw new Error("The receipt answer was empty.");
      }
      return receipt;
    },
  });
}

/**
 * `GET /landlord/tenancies?status=ACTIVE`: every active tenancy with what
 * it owes and its open charges, for the tenant and charge pickers of 130.
 * A caretaker gets only the tenancies of their properties.
 */
export function useActiveTenancies(isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.tenancyList(landlordProfileId ?? "", {
      status: "ACTIVE",
    }),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: tenancies } = await apiClient.GET("/landlord/tenancies", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          query: { status: "ACTIVE" },
        },
      });
      return tenancies ?? [];
    },
  });
}

/**
 * `GET /landlord/off-app-payments/{id}`: one off-app record, for the
 * waiting card opened from the ledger (130), with `recordedAt` and
 * whether it can still be withdrawn. Answers `null` for a record that is
 * gone (404): the card is then drawn from the ledger row.
 */
export function useOffAppPayment(offAppPaymentId: string | null) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.offAppPayment(
      landlordProfileId ?? "",
      offAppPaymentId ?? "",
    ),
    enabled: landlordProfileId !== null && offAppPaymentId !== null,
    queryFn: async () => {
      try {
        const { data: offAppPayment } = await apiClient.GET(
          "/landlord/off-app-payments/{id}",
          {
            params: {
              header: requireLandlordProfileHeader(landlordProfileId),
              path: { id: offAppPaymentId ?? "" },
            },
          },
        );
        return offAppPayment ?? null;
      } catch (thrownValue) {
        if (isNotFound(thrownValue)) {
          return null;
        }
        throw thrownValue;
      }
    },
  });
}
