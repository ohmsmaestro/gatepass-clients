import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isReminderIntervalOn } from "../../../shared/api/adapters";
import { afterReminderSettingsSaved } from "../../../shared/api/invalidate";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

interface SaveReminderSettingsInput {
  settings: Schema<"LandlordReminderSettings">;
  /** `version` of the settings the switches were filled from, sent as `If-Match`; `null` when none were loaded. */
  version: number | null;
}

/**
 * `PUT /landlord/reminder-settings`: saves the schedule; future reminders
 * are planned again. Answers the saved settings, which 127 renders. Throws
 * `CONFLICT_STALE_VERSION` when the schedule was saved elsewhere meanwhile.
 */
export function useSaveReminderSettings() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ settings, version }: SaveReminderSettingsInput) => {
      const { data: savedSettings } = await apiClient.PUT(
        "/landlord/reminder-settings",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              ...(version === null ? {} : { "If-Match": String(version) }),
            },
          },
          body: settings,
        },
      );
      if (!savedSettings) {
        throw new Error("The reminder settings answer was empty.");
      }
      return savedSettings;
    },
    onSuccess(savedSettings, { settings }) {
      analytics.track("lnd_reminders_saved", {
        offsets: [...settings.daysBefore]
          .sort((first, second) => second - first)
          .join(","),
        late: isReminderIntervalOn(settings.lateEveryDays),
        summary: isReminderIntervalOn(settings.landlordSummaryAfterDays),
        channels: [...settings.channels].sort().join(","),
        tone: settings.tone,
      });
      if (landlordProfileId !== null) {
        queryClient.setQueryData(
          queryKeys.reminderSettings(landlordProfileId),
          savedSettings,
        );
        void afterReminderSettingsSaved(queryClient, landlordProfileId);
      }
    },
  });
}
