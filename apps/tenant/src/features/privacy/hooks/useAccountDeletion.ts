import { AppError } from "@gatepass/api-client";
import {
  reloadAccount,
  signOut,
  useApiClient,
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import { sendWithStepUp } from "../../../lib/stepUp";
import { useAccountDeletedStore } from "../../../state/accountDeleted";
// Not on the notifications feature's public surface yet; sign-out imports
// it the same way.
import { unregisterPush } from "../../notifications/shared";
import {
  type AccountDeletionRequest,
  cancelAccountDeletion,
  fetchBanks,
  fetchWallet,
  requestAccountDeletion,
  resolveRefundAccount,
} from "../api/privacyApi";
import { useRefundAccountStore } from "../state/refundAccount";

/** The wallet balance refunded before deletion: `GET /tenant/wallet` (62). */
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

/** The banks a refund can go to: `GET /tenant/banks`. */
export function useBanks() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.banks(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.banks,
    queryFn: () => fetchBanks(apiClient),
  });
}

/**
 * Name enquiry before the refund account is saved:
 * `POST /tenant/account/deletion/refund-account/resolve`. Throws
 * `ACCOUNT_NOT_FOUND` and `PAYMENTS_PROVIDER_UNAVAILABLE`.
 */
export function useResolveRefundAccount() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: ({
      bankCode,
      accountNumber,
    }: {
      bankCode: string;
      accountNumber: string;
    }) => resolveRefundAccount(apiClient, bankCode, accountNumber),
  });
}

interface DeleteAccountInput {
  request: AccountDeletionRequest;
  /** "Zenith Bank •••• 6610", for the result screen. */
  refundAccountLabel: string | null;
  /** Title of the PIN sheet. */
  stepUpTitle: string;
}

/**
 * "Delete my account": the PIN sheet (`ACCOUNT_DELETION`), then
 * `POST /tenant/account/deletion`. Never optimistic. Once the platform has
 * accepted, the phone signs out and wipes itself; the root navigator then
 * shows 63. The pending deletion is the platform's to remember
 * (`user.deletionScheduledFor` at the next sign-in on any phone).
 * Throws `DELETION_BLOCKED`, `REFUND_ACCOUNT_NAME_MISMATCH` and
 * `STEP_UP_CANCELLED` (the sheet was closed) as `AppError`.
 */
export function useDeleteAccount() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      request,
      refundAccountLabel,
      stepUpTitle,
    }: DeleteAccountInput) => {
      const accountDeletion = await sendWithStepUp(
        { purpose: "ACCOUNT_DELETION", title: stepUpTitle },
        (stepUpToken) =>
          requestAccountDeletion(apiClient, request, stepUpToken),
      );
      if (accountDeletion.status === "BLOCKED") {
        // Answered as a request that is blocked rather than as an error.
        throw new AppError({
          code: "DELETION_BLOCKED",
          message: "",
          details: [{ blockers: accountDeletion.blockers }],
        });
      }
      analytics.track("account_deletion_requested", {
        reason: request.reason,
        had_wallet_balance: accountDeletion.walletRefundKobo > 0,
      });
      useRefundAccountStore.getState().clear();
      useAccountDeletedStore.getState().show({
        walletRefundKobo: accountDeletion.walletRefundKobo,
        refundAccountLabel,
      });
      // Pushes stop while the session still exists; then the session is
      // revoked and the phone erases the session and the query cache.
      await unregisterPush();
      await signOut({ apiClient, queryClient });
      return accountDeletion;
    },
  });
}

/**
 * "Keep my account": `DELETE /tenant/account/deletion` during the grace
 * period. Afterwards `/auth/me` is read again, which no longer carries
 * `deletionScheduledFor`, so the sheet closes; the same when the platform
 * has no deletion to cancel (`NOT_FOUND`).
 */
export function useCancelAccountDeletion() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async () => {
      try {
        await cancelAccountDeletion(apiClient);
      } catch (thrownValue) {
        if (
          !(thrownValue instanceof AppError) ||
          thrownValue.code !== "NOT_FOUND"
        ) {
          throw thrownValue;
        }
      }
      // A note an earlier build of the app left on this phone.
      await useDevicePreferencesStore
        .getState()
        .update({ pendingAccountDeletion: null });
      await reloadAccount(apiClient);
    },
  });
}
