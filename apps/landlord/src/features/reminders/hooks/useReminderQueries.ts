import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

const HTTP_NOT_FOUND = 404;
const REMINDER_SETTINGS_STALE_MILLISECONDS = 5 * 60 * 1000;
const REMINDER_LOG_STALE_MILLISECONDS = 60 * 1000;
/** How many rows "Recently sent for you" asks for. */
const RECENT_REMINDER_COUNT = 5;

function isNotFound(thrownValue: unknown): boolean {
  const error = toAppError(thrownValue);
  return error.status === HTTP_NOT_FOUND || error.code === "NOT_FOUND";
}

/**
 * `GET /landlord/reminder-settings`: the schedule, its statistics and the
 * message templates (126). Answers `null` when nothing is saved to read:
 * the platform does not serve the route yet (HTTP 404), and 126 then shows
 * the designed defaults. Landlord only; pass `isEnabled: false` otherwise.
 */
export function useReminderSettings(isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.reminderSettings(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    staleTime: REMINDER_SETTINGS_STALE_MILLISECONDS,
    queryFn:
      async (): Promise<Schema<"LandlordReminderSettingsResponse"> | null> => {
        try {
          const { data: settings } = await apiClient.GET(
            "/landlord/reminder-settings",
            {
              params: {
                header: requireLandlordProfileHeader(landlordProfileId),
              },
            },
          );
          return settings ?? null;
        } catch (thrownValue) {
          // Not built on the platform yet: no saved schedule, not an error.
          if (isNotFound(thrownValue)) {
            return null;
          }
          throw thrownValue;
        }
      },
  });
}

/**
 * `GET /landlord/reminders/log`: the newest reminders sent to tenants
 * (126, "Recently sent for you"). An HTTP 404 (the route is not served
 * yet) is an empty log. Landlord only; pass `isEnabled: false` otherwise.
 */
export function useRecentReminders(isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.reminderLog(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    staleTime: REMINDER_LOG_STALE_MILLISECONDS,
    queryFn: async (): Promise<Schema<"LandlordReminderLogEntry">[]> => {
      try {
        const { data: reminderLog } = await apiClient.GET(
          "/landlord/reminders/log",
          {
            params: {
              header: requireLandlordProfileHeader(landlordProfileId),
              query: { limit: RECENT_REMINDER_COUNT },
            },
          },
        );
        return reminderLog?.items ?? [];
      } catch (thrownValue) {
        // Not built on the platform yet: nothing was sent.
        if (isNotFound(thrownValue)) {
          return [];
        }
        throw thrownValue;
      }
    },
  });
}

/**
 * The occupied units of the dashboard, as the tenant count of the hero when
 * the settings carry none (SYSTEM_DESIGN gap G-11). Shares the dashboard's
 * cache entry; `null` until it is known. Issued only when `isEnabled`.
 */
export function useOccupiedUnitCount(isEnabled: boolean): number | null {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const dashboardQuery = useQuery({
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
  });
  return dashboardQuery.data?.units.occupied ?? null;
}
