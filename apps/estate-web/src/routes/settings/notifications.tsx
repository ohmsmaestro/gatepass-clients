/** 205 · Settings — Notification preferences (WebNotifPrefs.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import type {
  NotificationChannel,
  NotificationPreferenceList,
} from "@/api/interfaces/notification-preferences";
import {
  getNotificationPreferencesApi,
  updateNotificationPreferencesApi,
} from "@/api/notification-preferences";
import LeaveGuard from "@/components/guards/leave-guard";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import NotificationPreferencesTable from "@/components/settings/notification-preferences-table";
import SettingsActions from "@/components/settings/settings-actions";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import CacheContext from "@/context/cache-context";
import { track } from "@/utils/functions/track";

const FORM_ID = "notification-preferences-form";
const NO_PREFERENCES: NotificationPreferenceList = [];

interface PreferenceValues {
  preferences: NotificationPreferenceList;
}

/**
 * What the signed-in person is told about, and where: one row per event,
 * one tick per channel. The matrix is theirs alone; every role sets its
 * own. A locked row (emergency alerts) is drawn ticked and cannot be
 * changed. Nothing is applied until "Save changes".
 */
const SettingsNotifications = () => {
  const { invalidate } = CacheContext.useContainer();
  const preferencesRequest = useFetcher(getNotificationPreferencesApi, {});
  const savePreferencesRequest = useRequest(updateNotificationPreferencesApi);
  /** The matrix as last saved here; newer than what the page loaded. */
  const [savedPreferences, setSavedPreferences] =
    useState<NotificationPreferenceList>();
  const notificationPreferences =
    savedPreferences ?? preferencesRequest.response;

  async function reloadPreferences() {
    setSavedPreferences(undefined);
    await preferencesRequest.makeRequest();
  }

  const formik = useFormik<PreferenceValues>({
    initialValues: { preferences: notificationPreferences ?? NO_PREFERENCES },
    enableReinitialize: true,
    async onSubmit(values) {
      const [updatedPreferences, error] =
        await savePreferencesRequest.makeRequest(values.preferences);
      if (error) {
        if (error.code === "PREFERENCE_LOCKED") {
          await reloadPreferences();
          NotifyError("That setting can’t be changed.");
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }
      const loadedPreferences = formik.initialValues.preferences;
      track("settings_saved", {
        tab: "notifications",
        // The catalogue codes of the rows that were switched.
        changed: values.preferences
          .filter((savedPreference) => {
            const loadedPreference = loadedPreferences.find(
              (preference) =>
                preference.eventType === savedPreference.eventType,
            );
            return (
              loadedPreference === undefined ||
              loadedPreference.console !== savedPreference.console ||
              loadedPreference.email !== savedPreference.email ||
              loadedPreference.sms !== savedPreference.sms
            );
          })
          .map((savedPreference) => savedPreference.eventType),
      });
      // Some platform versions answer the save with no body.
      setSavedPreferences(
        Array.isArray(updatedPreferences)
          ? updatedPreferences
          : values.preferences,
      );
      // The shell reads the emergency row to decide whether to ring.
      invalidate("notification-preferences");
      NotifySuccess("Changes saved");
    },
  });

  function changePreference(
    eventType: string,
    channel: NotificationChannel,
    isOn: boolean,
  ) {
    void formik.setFieldValue(
      "preferences",
      formik.values.preferences.map((notificationPreference) =>
        notificationPreference.eventType === eventType
          ? { ...notificationPreference, [channel]: isOn }
          : notificationPreference,
      ),
    );
  }

  const { error } = preferencesRequest;
  // The platform does not serve the matrix yet: nothing to set, not a failure.
  const isNotServed = error?.status === 404;

  return (
    <>
      <LeaveGuard isDirty={formik.dirty} />

      {notificationPreferences && notificationPreferences.length > 0 ? (
        <SettingsActions>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={savePreferencesRequest.isLoading}
            disabled={!formik.dirty}
          >
            Save changes
          </Button>
        </SettingsActions>
      ) : null}

      <Card isPadded={false}>
        <div className="px-5 pt-5">
          <CardHeader
            title="What you’re told about"
            subtitle="Just for you. Each person on the team sets their own."
          />
        </div>

        {notificationPreferences === undefined ? (
          isNotServed ? (
            <EmptyState
              title="Nothing to set yet"
              description="Notification preferences aren’t available yet. You’ll still get emergency alerts."
            />
          ) : error ? (
            <ErrorState
              message={
                isAccessDeniedError(error)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load your notification preferences."
              }
              onRetry={() => void preferencesRequest.makeRequest()}
              traceId={error.traceId}
            />
          ) : (
            <div className="px-5 pb-5">
              <SkeletonRows
                rows={7}
                label="Loading your notification preferences"
              />
            </div>
          )
        ) : notificationPreferences.length === 0 ? (
          <EmptyState
            title="Nothing to set yet"
            description="Your role has no notifications to choose from."
          />
        ) : (
          <form id={FORM_ID} onSubmit={formik.handleSubmit} noValidate>
            <NotificationPreferencesTable
              notificationPreferences={formik.values.preferences}
              isSaving={savePreferencesRequest.isLoading}
              onChange={changePreference}
            />
          </form>
        )}
      </Card>
    </>
  );
};

export default SettingsNotifications;
