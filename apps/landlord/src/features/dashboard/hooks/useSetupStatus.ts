import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

interface LandlordOnlyQueryOptions {
  /** Off for caretakers: these are the landlord's own records. */
  isEnabled: boolean;
}

/**
 * `GET /landlord/onboarding`: what is still missing (identity, payout
 * account, first property) for the set-up checklist on 111.
 */
export function useOnboardingStatus({ isEnabled }: LandlordOnlyQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.onboarding(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: onboarding } = await apiClient.GET("/landlord/onboarding", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!onboarding) {
        throw new Error("The onboarding answer was empty.");
      }
      return onboarding;
    },
  });
}

/**
 * `GET /landlord/payout-account`, read on 111 only for the payout hold
 * ("Payouts are on hold until …").
 */
export function usePayoutHold({ isEnabled }: LandlordOnlyQueryOptions) {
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
    select: (payoutAccount) => payoutAccount.hold ?? null,
  });
}

/**
 * Unread notifications for the bell's red dot on 111
 * (`GET /landlord/notifications`, one item, only `unread` is used).
 */
export function useUnreadNotificationCount() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.notificationsUnread(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: notifications } = await apiClient.GET(
        "/landlord/notifications",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: { limit: 1 },
          },
        },
      );
      return notifications?.unread ?? 0;
    },
  });
}
