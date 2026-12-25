import type { Schema } from "@gatepass/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { useLandlordContext } from "../../../shared/access/can";
import { queryKeys } from "../../../shared/api/keys";
import {
  type KeepsRunningLine,
  keepsRunningLines,
} from "../model/signOutSummary";

/**
 * The lines of "Keeps running while you’re out" on 149, read once from
 * what earlier screens saved (dashboard, account summary, payout account,
 * reminder settings); nothing is requested. Empty for a caretaker, and
 * when nothing is saved: the card is then left out.
 */
export function useSignOutSummary(): KeepsRunningLine[] {
  const queryClient = useQueryClient();
  const landlordContext = useLandlordContext();
  const landlordProfileId =
    landlordContext?.role === "LANDLORD"
      ? landlordContext.landlordProfileId
      : null;
  return useMemo(() => {
    if (landlordProfileId === null) {
      return [];
    }
    return keepsRunningLines({
      account: queryClient.getQueryData<Schema<"LandlordAccount">>(
        queryKeys.account(landlordProfileId),
      ),
      dashboard: queryClient.getQueryData<Schema<"LandlordDashboard">>(
        queryKeys.dashboard(landlordProfileId),
      ),
      payoutAccount: queryClient.getQueryData<
        Schema<"LandlordPayoutAccountSummary">
      >(queryKeys.payoutAccount(landlordProfileId)),
      reminderSettings: queryClient.getQueryData<
        Schema<"LandlordReminderSettingsResponse">
      >(queryKeys.reminderSettings(landlordProfileId)),
    });
  }, [queryClient, landlordProfileId]);
}
