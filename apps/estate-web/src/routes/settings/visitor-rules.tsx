/** 200 · Settings — Visitor rules (WebVisitorRules.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import type { VisitorRules } from "@/api/interfaces/settings";
import { getVisitorRulesApi, updateVisitorRulesApi } from "@/api/settings";
import LeaveGuard from "@/components/guards/leave-guard";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import RuleRow from "@/components/settings/rule-row";
import SettingsActions from "@/components/settings/settings-actions";
import SettingsSection from "@/components/settings/settings-section";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ValueMenu, type ValueMenuOption } from "@/components/ui/value-menu";
import AuthContext from "@/context/auth-context";
import { visitorRulesSchema } from "@/schema/estate";
import {
  NO_PERMISSION_MESSAGE,
  STALE_VERSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import { TIME_OPTIONS, toHoursAndMinutes } from "@/utils/functions/local-time";
import { changedFieldNames } from "@/utils/functions/analytics-buckets";
import { track } from "@/utils/functions/track";

const FORM_ID = "visitor-rules-form";
const HOURS_PER_DAY = 24;
const MONTHS_PER_YEAR = 12;

/** Used when the platform sends no `options{}` (estate PRD 6.13, platform A-10). */
const FALLBACK_OPTIONS = {
  longestGuestPassHours: [24, 48, 72, 168],
  guestsPerEvent: [10, 20, 40, 60, 100],
  deliveryLimitMinutes: [10, 15, 20, 30],
  visitRetentionMonths: [12, 24, 36],
};

function pluralOf(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** 72 → "3 days"; a value that is not whole days stays in hours. */
function passLengthLabel(hours: number): string {
  return hours % HOURS_PER_DAY === 0
    ? pluralOf(hours / HOURS_PER_DAY, "day", "days")
    : pluralOf(hours, "hour", "hours");
}

/** 24 → "2 years"; a value that is not whole years stays in months. */
function retentionLabel(months: number): string {
  return months % MONTHS_PER_YEAR === 0
    ? pluralOf(months / MONTHS_PER_YEAR, "year", "years")
    : pluralOf(months, "month", "months");
}

/** The allowed values as menu options, always including the current one. */
function menuOptionsOf(
  allowedValues: number[] | undefined,
  fallbackValues: number[],
  currentValue: number,
  labelOf: (optionValue: number) => string,
): ValueMenuOption<number>[] {
  const optionValues = allowedValues?.length ? allowedValues : fallbackValues;
  const everyValue = optionValues.includes(currentValue)
    ? optionValues
    : [...optionValues, currentValue];
  return [...everyValue]
    .sort((firstValue, secondValue) => firstValue - secondValue)
    .map((optionValue) => ({
      value: optionValue,
      label: labelOf(optionValue),
    }));
}

function ruleValuesOf(visitorRules: VisitorRules | undefined) {
  return {
    askResidentForWalkIns: visitorRules?.askResidentForWalkIns ?? false,
    photoEveryWalkIn: visitorRules?.photoEveryWalkIn ?? false,
    idRequiredForWalkIns: visitorRules?.idRequiredForWalkIns ?? false,
    longestGuestPassHours: visitorRules?.longestGuestPassHours ?? 0,
    guestsPerEvent: visitorRules?.guestsPerEvent ?? 0,
    deliveryLimitMinutes: visitorRules?.deliveryLimitMinutes ?? 0,
    residentsCanAddStaff: visitorRules?.residentsCanAddStaff ?? false,
    quietFrom: toHoursAndMinutes(visitorRules?.quietFrom, "23:00"),
    quietTo: toHoursAndMinutes(visitorRules?.quietTo, "05:00"),
    visitRetentionMonths: visitorRules?.visitRetentionMonths ?? 0,
  };
}

type RuleValues = ReturnType<typeof ruleValuesOf>;
type SwitchRuleName =
  | "askResidentForWalkIns"
  | "photoEveryWalkIn"
  | "idRequiredForWalkIns"
  | "residentsCanAddStaff";

/**
 * The estate's policy for walk-ins, passes, quiet hours and retention.
 * Estate managers edit it; every other role reads it. The rules drive the
 * guard app and the limits residents see, so nothing is applied until
 * "Save changes".
 */
const SettingsVisitorRules = () => {
  const { can } = AuthContext.useContainer();
  const canEdit = can("SETTINGS");
  const rulesRequest = useFetcher(getVisitorRulesApi, {});
  const saveRulesRequest = useRequest(updateVisitorRulesApi);
  /** The rules as last saved here; newer than what the page loaded. */
  const [savedRules, setSavedRules] = useState<VisitorRules>();
  const visitorRules = savedRules ?? rulesRequest.response;

  async function reloadRules() {
    setSavedRules(undefined);
    await rulesRequest.makeRequest();
  }

  const formik = useFormik<RuleValues>({
    initialValues: ruleValuesOf(visitorRules),
    enableReinitialize: true,
    validationSchema: visitorRulesSchema,
    async onSubmit(values) {
      if (!visitorRules) {
        return;
      }
      const [updatedRules, error] = await saveRulesRequest.makeRequest({
        version: visitorRules.version,
        ...values,
        // Not drawn on this screen: sent back as they were read.
        acceptedIdTypes: visitorRules.acceptedIdTypes,
        walkInLimitMinutes: visitorRules.walkInLimitMinutes,
      });

      if (error) {
        if (error.code === "RULE_LOCKED") {
          await reloadRules();
          NotifyError("That setting can’t be changed.");
          return;
        }
        if (isStaleVersionError(error)) {
          await reloadRules();
          NotifyWarning(STALE_VERSION_MESSAGE);
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }

      track("settings_saved", {
        tab: "visitor-rules",
        changed: changedFieldNames(formik.initialValues, values),
      });
      setSavedRules(updatedRules);
      NotifySuccess("Changes saved");
    },
  });

  if (!visitorRules) {
    return (
      <Card>
        {rulesRequest.error ? (
          <ErrorState
            message={
              isAccessDeniedError(rulesRequest.error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the visitor rules."
            }
            onRetry={() => void rulesRequest.makeRequest()}
          />
        ) : (
          <SkeletonRows rows={8} label="Loading the visitor rules" />
        )}
      </Card>
    );
  }

  const { values } = formik;
  const photoRetentionDays = visitorRules.gatePhotoRetentionDays;

  function switchFor(
    ruleName: SwitchRuleName,
    labelIds: { titleId: string; descriptionId: string },
  ) {
    return (
      <Switch
        isOn={values[ruleName]}
        onChange={(isOn) => void formik.setFieldValue(ruleName, isOn)}
        labelledBy={labelIds.titleId}
        describedBy={labelIds.descriptionId}
        disabled={!canEdit}
      />
    );
  }

  return (
    <>
      <LeaveGuard isDirty={formik.dirty} />

      {canEdit ? (
        <SettingsActions>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={saveRulesRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty)}
          >
            Save changes
          </Button>
        </SettingsActions>
      ) : (
        <Callout variant="info">
          Only an estate manager can change these rules.
        </Callout>
      )}

      <Card isPadded={false}>
        <form id={FORM_ID} onSubmit={formik.handleSubmit} noValidate>
          <SettingsSection
            title="Walk-ins"
            description="Visitors who arrive without a pass."
          >
            <RuleRow
              id="ask-resident"
              title="Ask the resident before letting them in"
              description="The guard calls through the app. No answer means no entry."
            >
              {(labelIds) => switchFor("askResidentForWalkIns", labelIds)}
            </RuleRow>
            <RuleRow
              id="photo-walk-in"
              title="Photo every walk-in"
              description={`Kept ${photoRetentionDays} days, then deleted`}
            >
              {(labelIds) => switchFor("photoEveryWalkIn", labelIds)}
            </RuleRow>
            <RuleRow
              id="id-walk-in"
              title="ID needed for walk-ins"
              description="NIN slip, driver’s licence or voter’s card"
            >
              {(labelIds) => switchFor("idRequiredForWalkIns", labelIds)}
            </RuleRow>
          </SettingsSection>

          <SettingsSection
            title="Passes"
            description="Limits residents see when they make passes."
          >
            <RuleRow
              id="longest-pass"
              title="Longest guest pass"
              description="Residents can’t make passes longer than this"
            >
              {({ titleId }) => (
                <ValueMenu
                  labelledBy={titleId}
                  disabled={!canEdit}
                  value={values.longestGuestPassHours}
                  onChange={(hours) =>
                    void formik.setFieldValue("longestGuestPassHours", hours)
                  }
                  options={menuOptionsOf(
                    visitorRules.options?.longestGuestPassHours,
                    FALLBACK_OPTIONS.longestGuestPassHours,
                    values.longestGuestPassHours,
                    passLengthLabel,
                  )}
                />
              )}
            </RuleRow>
            <RuleRow
              id="guests-per-event"
              title="Guests per event"
              description="Bigger events need your approval"
            >
              {({ titleId }) => (
                <ValueMenu
                  labelledBy={titleId}
                  disabled={!canEdit}
                  value={values.guestsPerEvent}
                  onChange={(guests) =>
                    void formik.setFieldValue("guestsPerEvent", guests)
                  }
                  options={menuOptionsOf(
                    visitorRules.options?.guestsPerEvent,
                    FALLBACK_OPTIONS.guestsPerEvent,
                    values.guestsPerEvent,
                    (guests) => pluralOf(guests, "guest", "guests"),
                  )}
                />
              )}
            </RuleRow>
            <RuleRow
              id="delivery-limit"
              title="Delivery time limit"
              description="Guard is reminded when a rider stays longer"
            >
              {({ titleId }) => (
                <ValueMenu
                  labelledBy={titleId}
                  disabled={!canEdit}
                  value={values.deliveryLimitMinutes}
                  onChange={(minutes) =>
                    void formik.setFieldValue("deliveryLimitMinutes", minutes)
                  }
                  options={menuOptionsOf(
                    visitorRules.options?.deliveryLimitMinutes,
                    FALLBACK_OPTIONS.deliveryLimitMinutes,
                    values.deliveryLimitMinutes,
                    (minutes) => pluralOf(minutes, "minute", "minutes"),
                  )}
                />
              )}
            </RuleRow>
            <RuleRow
              id="staff-schedule"
              title="Residents can add staff on a schedule"
              description="Cleaners, drivers and cooks"
            >
              {(labelIds) => switchFor("residentsCanAddStaff", labelIds)}
            </RuleRow>
          </SettingsSection>

          <SettingsSection
            title="Quiet hours"
            description="Stricter checks at night."
          >
            <RuleRow
              id="quiet-hours"
              title="Quiet hours"
              description="Walk-ins and deliveries need a call to the resident"
            >
              {({ titleId }) => (
                <div className="flex shrink-0 items-center gap-2">
                  <span id="quiet-from-label" className="sr-only">
                    Quiet hours start
                  </span>
                  <ValueMenu
                    labelledBy={`${titleId} quiet-from-label`}
                    disabled={!canEdit}
                    value={values.quietFrom}
                    onChange={(quietFrom) =>
                      void formik.setFieldValue("quietFrom", quietFrom)
                    }
                    options={TIME_OPTIONS}
                  />
                  <span className="text-content-muted" aria-hidden="true">
                    –
                  </span>
                  <span id="quiet-to-label" className="sr-only">
                    Quiet hours end
                  </span>
                  <ValueMenu
                    labelledBy={`${titleId} quiet-to-label`}
                    disabled={!canEdit}
                    value={values.quietTo}
                    onChange={(quietTo) =>
                      void formik.setFieldValue("quietTo", quietTo)
                    }
                    options={TIME_OPTIONS}
                  />
                </div>
              )}
            </RuleRow>
            {formik.errors.quietTo ? (
              <p role="alert" className="mt-2 text-sm text-danger-fg">
                {formik.errors.quietTo}
              </p>
            ) : null}
          </SettingsSection>

          <SettingsSection
            title="Privacy"
            description="Required under the NDPA 2023."
          >
            <RuleRow
              id="photo-retention"
              title={`Delete gate photos after ${photoRetentionDays} days`}
              description="Can’t be turned off"
            >
              {({ titleId, descriptionId }) => (
                <Switch
                  isOn
                  isLocked
                  onChange={() => undefined}
                  labelledBy={titleId}
                  describedBy={descriptionId}
                />
              )}
            </RuleRow>
            <RuleRow
              id="visit-retention"
              title={`Delete visit records after ${retentionLabel(values.visitRetentionMonths)}`}
              description="Kept for estate security reviews"
            >
              {({ titleId }) => (
                <ValueMenu
                  labelledBy={titleId}
                  disabled={!canEdit}
                  value={values.visitRetentionMonths}
                  onChange={(months) =>
                    void formik.setFieldValue("visitRetentionMonths", months)
                  }
                  options={menuOptionsOf(
                    visitorRules.options?.visitRetentionMonths,
                    FALLBACK_OPTIONS.visitRetentionMonths,
                    values.visitRetentionMonths,
                    retentionLabel,
                  )}
                />
              )}
            </RuleRow>
          </SettingsSection>
        </form>
      </Card>
    </>
  );
};

export default SettingsVisitorRules;
