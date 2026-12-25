import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { useLandlordContext } from "../../../shared/access/can";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  type AccountOverviewLines,
  type AccountRead,
  currentMonthKey,
  linesFromAccountSummary,
  linesFromSeparateReads,
  loadingAccountOverviewLines,
} from "../model/accountOverview";

interface LandlordOnlyQueryOptions {
  /** Off for caretakers, and for a read that is not needed. */
  isEnabled: boolean;
}

/**
 * `GET /landlord/account`: profile, identity check and the sub-lines of
 * 137 in one answer. Landlord only.
 */
function useAccountSummary({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.account(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: account } = await apiClient.GET("/landlord/account", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!account) {
        throw new Error("The account answer was empty.");
      }
      return account;
    },
  });
}

/** `GET /landlord/payout-account`, for "GTBank •••• 4821 · next business day". */
function usePayoutAccountSummary({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.payoutAccount(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: payoutAccount } = await apiClient.GET(
        "/landlord/payout-account",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      if (!payoutAccount) {
        throw new Error("The payout account answer was empty.");
      }
      return payoutAccount;
    },
  });
}

/**
 * `GET /landlord/settlements?month`: only `paidOutKobo` of the current
 * month is used. A failure (the endpoint answers 404 until it is built)
 * leaves "Settlements" without a sub-line.
 */
function useSettlementsOfMonth(
  month: string,
  { isEnabled }: LandlordOnlyQueryOptions,
) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.settlements(landlordProfileId ?? "", month),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: settlements } = await apiClient.GET(
        "/landlord/settlements",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: { month },
          },
        },
      );
      if (!settlements) {
        throw new Error("The settlements answer was empty.");
      }
      return settlements;
    },
  });
}

/**
 * `GET /landlord/reminder-settings`: on or off, and for how many tenants.
 * A failure (404 until the endpoint is built) hides the sub-line and the
 * pill.
 */
function useReminderSettingsSummary({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.reminderSettings(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: reminderSettings } = await apiClient.GET(
        "/landlord/reminder-settings",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      if (!reminderSettings) {
        throw new Error("The reminder settings answer was empty.");
      }
      return reminderSettings;
    },
  });
}

/**
 * `GET /landlord/tenant-invites`, counted by status on the phone. The same
 * key and answer as the list of 121.
 */
function useTenantInviteCounts({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.tenantInvites(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: invites } = await apiClient.GET(
        "/landlord/tenant-invites",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      return invites ?? [];
    },
  });
}

/** `GET /landlord/caretakers`: the same key and answer as the list of 138. */
function useCaretakerSummary({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.caretakers(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: caretakers } = await apiClient.GET("/landlord/caretakers", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      return caretakers ?? [];
    },
  });
}

function toAccountRead<ReadData>(
  query: UseQueryResult<ReadData>,
): AccountRead<ReadData> {
  return { data: query.data, isPending: query.isPending };
}

interface AccountOverview {
  lines: AccountOverviewLines;
  /** The identity check of the active landlord profile, once known. */
  kycStatus: "NOT_STARTED" | "PENDING" | "VERIFIED" | "FAILED" | null;
  /** The error of a refresh that failed while saved data is on screen. */
  staleError: unknown;
  /** When the saved data on screen was fetched. */
  dataUpdatedAt: number;
  /** Reloads `/auth/me` and every read behind the screen. */
  refresh: () => Promise<void>;
}

/**
 * Everything 137 · Landlord account shows under its rows. The summary
 * endpoint answers all of it in one request; while it cannot answer, the
 * five separate cached reads of gap G-13 stand in, each filling only its
 * own row. A caretaker gets no rows, and none of these requests is sent.
 */
export function useAccountOverview(): AccountOverview {
  const apiClient = useApiClient();
  const landlordContext = useLandlordContext();
  const isLandlord = landlordContext?.role === "LANDLORD";
  const month = currentMonthKey();

  const accountQuery = useAccountSummary({ isEnabled: isLandlord });
  // The separate reads start only once the summary has failed with nothing saved.
  const usesSeparateReads =
    isLandlord && accountQuery.data === undefined && accountQuery.isError;
  const separateOptions = { isEnabled: usesSeparateReads };
  const payoutAccountQuery = usePayoutAccountSummary(separateOptions);
  const settlementsQuery = useSettlementsOfMonth(month, separateOptions);
  const reminderSettingsQuery = useReminderSettingsSummary(separateOptions);
  const tenantInvitesQuery = useTenantInviteCounts(separateOptions);
  const caretakersQuery = useCaretakerSummary(separateOptions);

  const account = accountQuery.data;
  const lines =
    account !== undefined
      ? linesFromAccountSummary(account)
      : usesSeparateReads
        ? linesFromSeparateReads({
            payoutAccount: toAccountRead(payoutAccountQuery),
            settlements: toAccountRead(settlementsQuery),
            reminderSettings: toAccountRead(reminderSettingsQuery),
            tenantInvites: toAccountRead(tenantInvitesQuery),
            caretakers: toAccountRead(caretakersQuery),
          })
        : loadingAccountOverviewLines;

  // The first read that shows saved data after a failed refresh.
  const staleQuery = (
    usesSeparateReads
      ? [
          payoutAccountQuery,
          tenantInvitesQuery,
          caretakersQuery,
          settlementsQuery,
          reminderSettingsQuery,
        ]
      : [accountQuery]
  ).find((query) => query.data !== undefined && query.error !== null);

  const refetchAccount = accountQuery.refetch;
  const refetchPayoutAccount = payoutAccountQuery.refetch;
  const refetchSettlements = settlementsQuery.refetch;
  const refetchReminderSettings = reminderSettingsQuery.refetch;
  const refetchTenantInvites = tenantInvitesQuery.refetch;
  const refetchCaretakers = caretakersQuery.refetch;
  const refresh = useCallback(async () => {
    // `/auth/me` carries the name, photo, memberships and identity status.
    const reloads: Promise<unknown>[] = [
      reloadAccount(apiClient).catch(() => null),
    ];
    if (isLandlord) {
      reloads.push(refetchAccount());
    }
    if (usesSeparateReads) {
      reloads.push(
        refetchPayoutAccount(),
        refetchSettlements(),
        refetchReminderSettings(),
        refetchTenantInvites(),
        refetchCaretakers(),
      );
    }
    await Promise.all(reloads);
  }, [
    apiClient,
    isLandlord,
    usesSeparateReads,
    refetchAccount,
    refetchPayoutAccount,
    refetchSettlements,
    refetchReminderSettings,
    refetchTenantInvites,
    refetchCaretakers,
  ]);

  return {
    lines,
    kycStatus:
      landlordContext?.role === "LANDLORD"
        ? (account?.kycStatus ?? landlordContext.kycStatus)
        : null,
    staleError: staleQuery?.error ?? null,
    dataUpdatedAt: staleQuery?.dataUpdatedAt ?? 0,
    refresh,
  };
}
