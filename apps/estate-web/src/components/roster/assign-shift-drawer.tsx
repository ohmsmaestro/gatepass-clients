/** 179 · Shift roster — assign shift (WebAssignShift.dc.html) */
import { DevicePhoneMobileIcon } from "@heroicons/react/24/outline";
import {
  dateFromLagosDayAndMinutes,
  firstNameOf,
  lagosMinutesOfDay,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useMemo, useState } from "react";
import type { ApiError } from "@/api/client/request";
import type {
  RosterCandidate,
  RosterHours,
  Shift,
} from "@/api/interfaces/roster";
import {
  createShiftApi,
  getRosterCandidatesApi,
  unassignShiftApi,
  updateShiftApi,
} from "@/api/roster";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Checkbox from "@/components/ui/checkbox";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import {
  type AssignShiftFormValues,
  SHIFT_TIME_OPTIONS,
  assignShiftSchema,
} from "@/schema/roster";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import {
  type LocatedSlot,
  REPEAT_OPTIONS,
  candidateReasonLine,
  gatePhonePhrase,
  slotSummary,
} from "@/utils/functions/roster";
import { RefetchHairline } from "@/components/ui/refetch-hairline";
import { track } from "@/utils/functions/track";

const FORM_ID = "assign-shift-form";
const MINUTES_PER_DAY = 24 * 60;
/** Refusals the drawer shows above its buttons, not as a toast. */
const INLINE_ERROR_CODES = [
  "ROSTER_CONSECUTIVE_HOURS",
  "ROSTER_OVERLAP",
  "GATE_CLOSED",
];

interface AssignShiftDrawerProps {
  isOpen: boolean;
  /** The slot being filled or changed; `null` while the roster loads. */
  locatedSlot: LocatedSlot | null;
  /** The guard the gap banner suggested ("Assign Chika"). */
  suggestedGuardId: string | null;
  /** Hours per guard of the shown week, for "already at 84 h this week". */
  rosterHours: RosterHours[];
  onClose: () => void;
  /** A shift was assigned, changed or unassigned: the grid is stale. */
  onSaved: () => void;
}

function minutesText(timestamp: string | undefined, fallback: number): string {
  return String(timestamp ? lagosMinutesOfDay(timestamp) : fallback);
}

/** The two instants of the form's hours on the slot's day. */
function shiftInstants(
  dayKey: string,
  startMinutesText: string,
  endMinutesText: string,
): { startsAt: string; endsAt: string } | null {
  const startMinutes = Number(startMinutesText);
  const endMinutes = Number(endMinutesText);
  if (
    startMinutesText === "" ||
    endMinutesText === "" ||
    startMinutes === endMinutes
  ) {
    return null;
  }
  const startsAt = dateFromLagosDayAndMinutes(dayKey, startMinutes);
  // An end at or before the start is the next morning (a night shift).
  const endsAt = dateFromLagosDayAndMinutes(
    dayKey,
    endMinutes > startMinutes ? endMinutes : endMinutes + MINUTES_PER_DAY,
  );
  return startsAt && endsAt
    ? { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }
    : null;
}

/**
 * `/roster?assign=:shiftId`: fills one empty slot. "Who’s free" lists the
 * guards the platform offers for the gate and hours, each with its
 * reason; a guard who would work 14 hours in a row is greyed and cannot
 * be picked, while a guard over 72 hours is only warned about. "Text
 * Chika now" publishes this one shift at once; otherwise it is a draft
 * until "Publish roster". Opened on a planned shift, the same drawer is
 * "Change shift" with "Unassign" (not designed, estate PRD 6.7).
 */
const AssignShiftDrawer = ({
  isOpen,
  locatedSlot,
  suggestedGuardId,
  rosterHours,
  onClose,
  onSaved,
}: AssignShiftDrawerProps) => {
  const createRequest = useRequest(createShiftApi);
  const updateRequest = useRequest(updateShiftApi);
  const unassignRequest = useRequest(unassignShiftApi);
  const [refusalMessage, setRefusalMessage] = useState<string | null>(null);

  const slot = locatedSlot?.slot ?? null;
  const currentGuard = slot?.guard ?? null;
  const isChanging = currentGuard !== null;
  const gateName = locatedSlot?.gateName ?? "";

  const initialValues = useMemo(
    (): AssignShiftFormValues => ({
      guardId: currentGuard?.id ?? "",
      startMinutes: minutesText(slot?.startsAt, 7 * 60),
      endMinutes: minutesText(slot?.endsAt, 19 * 60),
      repeat: "NONE",
      notifyNow: true,
    }),
    [currentGuard?.id, slot?.startsAt, slot?.endsAt],
  );

  const formik = useFormik<AssignShiftFormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema: assignShiftSchema,
    async onSubmit(values) {
      const instants = slot
        ? shiftInstants(slot.date, values.startMinutes, values.endMinutes)
        : null;
      if (!locatedSlot || !slot?.shiftId || !instants) {
        return;
      }
      const shiftVersion = slot.version;
      if (currentGuard && shiftVersion === undefined) {
        // A slot with a shift always carries its version; without one the
        // grid is from an older answer and has to be read again.
        NotifyWarning(
          "Someone else changed this shift. Review and save again.",
        );
        onSaved();
        return;
      }
      setRefusalMessage(null);
      const [savedShift, error] =
        currentGuard && shiftVersion !== undefined
          ? await updateRequest.makeRequest({
              shiftId: slot.shiftId,
              version: shiftVersion,
              guardId: values.guardId,
              ...instants,
              notifyNow: values.notifyNow,
            })
          : await createRequest.makeRequest({
              gateId: locatedSlot.gateId,
              guardId: values.guardId,
              ...instants,
              repeat: values.repeat,
              notifyNow: values.notifyNow,
            });
      if (error) {
        showError(error);
        return;
      }
      const isOverWeeklyHours = (savedShift.warnings ?? []).some(
        (warning) => warning.code === "ROSTER_WEEKLY_HOURS",
      );
      if (currentGuard) {
        track("shift_changed", {
          notifyNow: values.notifyNow,
          overWeeklyHours: isOverWeeklyHours,
        });
      } else {
        track("shift_assigned", {
          repeat: values.repeat,
          notifyNow: values.notifyNow,
          overWeeklyHours: isOverWeeklyHours,
        });
      }
      announceSaved(savedShift, values.notifyNow);
    },
  });

  const instants = slot
    ? shiftInstants(
        slot.date,
        formik.values.startMinutes,
        formik.values.endMinutes,
      )
    : null;
  const candidatesRequest = useFetcher(
    getRosterCandidatesApi,
    {
      gateId: isOpen ? (locatedSlot?.gateId ?? "") : "",
      startsAt: instants?.startsAt ?? "",
      endsAt: instants?.endsAt ?? "",
    },
    ["gateId", "startsAt", "endsAt"],
  );
  const candidatesError = candidatesRequest.error;
  // The platform does not offer candidates yet: nobody to pick from.
  const isNotServed = candidatesError?.status === 404;

  /** The platform's list, with the shift's own guard always on it. */
  const candidates = useMemo((): RosterCandidate[] => {
    const offeredCandidates =
      candidatesError || !candidatesRequest.response
        ? []
        : candidatesRequest.response;
    if (!currentGuard) {
      return offeredCandidates;
    }
    const currentCandidate = offeredCandidates.find(
      (candidate) => candidate.guardId === currentGuard.id,
    );
    return [
      {
        guardId: currentGuard.id,
        name: currentGuard.name,
        // The platform lists the guard as busy with this very shift.
        availability: "On this shift now",
        hoursThisWeek:
          currentCandidate?.hoursThisWeek ??
          rosterHours.find(
            (guardHours) => guardHours.guard.id === currentGuard.id,
          )?.hours ??
          0,
        usualGate: currentCandidate?.usualGate ?? null,
        selectable: true,
        blockReason: null,
      },
      ...offeredCandidates.filter(
        (candidate) => candidate.guardId !== currentGuard.id,
      ),
    ];
  }, [candidatesRequest.response, candidatesError, currentGuard, rosterHours]);

  const hasLoadedCandidates =
    candidatesRequest.response !== undefined || candidatesError !== null;

  // Preselect the suggested guard, or the first one who can be picked.
  const { setFieldValue } = formik;
  const chosenGuardId = formik.values.guardId;
  useEffect(() => {
    if (!isOpen || candidates.length === 0) {
      return;
    }
    const isChosenSelectable = candidates.some(
      (candidate) =>
        candidate.guardId === chosenGuardId && candidate.selectable,
    );
    if (isChosenSelectable) {
      return;
    }
    const selectableCandidates = candidates.filter(
      (candidate) => candidate.selectable,
    );
    const preselectedCandidate =
      selectableCandidates.find(
        (candidate) => candidate.guardId === suggestedGuardId,
      ) ?? selectableCandidates[0];
    void setFieldValue("guardId", preselectedCandidate?.guardId ?? "");
  }, [isOpen, candidates, chosenGuardId, suggestedGuardId, setFieldValue]);

  useEffect(() => {
    if (!isOpen) {
      setRefusalMessage(null);
    }
  }, [isOpen]);

  const chosenCandidate = candidates.find(
    (candidate) => candidate.guardId === formik.values.guardId,
  );
  const chosenFirstName = chosenCandidate
    ? firstNameOf(chosenCandidate.name)
    : "";

  function showError(error: ApiError) {
    if (error.code && INLINE_ERROR_CODES.includes(error.code)) {
      setRefusalMessage(error.message);
      void candidatesRequest.makeRequest();
      return;
    }
    if (error.status === 404) {
      NotifyError("This shift is no longer on the roster.");
      onSaved();
      return;
    }
    if (isStaleVersionError(error)) {
      NotifyWarning("Someone else changed this shift. Review and save again.");
      onSaved();
      return;
    }
    NotifyError(
      isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
    );
  }

  function announceSaved(savedShift: Shift, wasTextedNow: boolean) {
    for (const warning of savedShift.warnings ?? []) {
      NotifyWarning(warning.message);
    }
    if (wasTextedNow) {
      NotifySuccess(`${chosenFirstName} assigned · texted now`);
    }
    formik.resetForm();
    onSaved();
  }

  async function unassignShift() {
    if (!slot?.shiftId || !currentGuard) {
      return;
    }
    const [, error] = await unassignRequest.makeRequest(slot.shiftId);
    if (error) {
      showError(error);
      return;
    }
    track("shift_unassigned");
    NotifySuccess(`${firstNameOf(currentGuard.name)} unassigned`);
    formik.resetForm();
    onSaved();
  }

  function closeDrawer() {
    formik.resetForm();
    onClose();
  }

  function errorOf(fieldName: keyof AssignShiftFormValues): string | undefined {
    return formik.touched[fieldName] || formik.submitCount > 0
      ? formik.errors[fieldName]
      : undefined;
  }

  function candidateOptions() {
    return candidates.map((candidate) => ({
      value: candidate.guardId,
      title: candidate.name,
      description: candidateReasonLine(
        candidate,
        gateName,
        rosterHours.find(
          (guardHours) => guardHours.guard.id === candidate.guardId,
        )?.overLimit ?? false,
      ),
      disabled: !candidate.selectable,
    }));
  }

  const isSaving = createRequest.isLoading || updateRequest.isLoading;
  const isUnchanged = isChanging && !formik.dirty;
  const hasSelectableCandidate = candidates.some(
    (candidate) => candidate.selectable,
  );
  const submitLabel = isChanging
    ? "Save changes"
    : chosenFirstName
      ? `Assign ${chosenFirstName}`
      : "Assign";

  return (
    <Drawer
      isOpen={isOpen}
      onClose={closeDrawer}
      title={isChanging ? "Change shift" : "Assign a shift"}
      description={locatedSlot ? slotSummary(locatedSlot) : undefined}
      dimensions="sm"
      footer={
        <>
          {isChanging ? (
            <Button
              variant="ghost-danger"
              dimension="md"
              className="mr-auto"
              isLoading={unassignRequest.isLoading}
              disabled={isSaving}
              onClick={() => void unassignShift()}
            >
              Unassign
            </Button>
          ) : null}
          <Button variant="outline" dimension="md" onClick={closeDrawer}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={isSaving}
            disabled={
              locatedSlot === null ||
              !chosenCandidate ||
              isUnchanged ||
              unassignRequest.isLoading
            }
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      {locatedSlot === null ? (
        <SkeletonRows rows={6} label="Loading the shift" />
      ) : (
        <form
          id={FORM_ID}
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          {candidatesError && !isNotServed ? (
            <ErrorState
              message={
                isAccessDeniedError(candidatesError)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load who’s free."
              }
              onRetry={() => void candidatesRequest.makeRequest()}
              traceId={candidatesError.traceId}
            />
          ) : !hasLoadedCandidates && candidates.length === 0 ? (
            <SkeletonRows rows={3} label="Loading who’s free" />
          ) : candidates.length === 0 || !hasSelectableCandidate ? (
            <>
              {candidates.length > 0 ? (
                <RadioCardGroup
                  label="Who’s free"
                  value={formik.values.guardId}
                  onChange={(guardId) =>
                    void formik.setFieldValue("guardId", guardId)
                  }
                  options={candidateOptions()}
                />
              ) : null}
              <EmptyState title="Nobody is free for this slot. Change the times or add a guard." />
            </>
          ) : (
            <div
              aria-busy={candidatesRequest.isLoading}
              className={
                candidatesRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={candidatesRequest.isLoading} />
              <RadioCardGroup
                label="Who’s free"
                value={formik.values.guardId}
                onChange={(guardId) => {
                  setRefusalMessage(null);
                  void formik.setFieldValue("guardId", guardId);
                }}
                options={candidateOptions()}
                error={errorOf("guardId")}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Select
              id="assign-shift-starts"
              label="Starts"
              isRequired
              {...formik.getFieldProps("startMinutes")}
              error={errorOf("startMinutes")}
            >
              {SHIFT_TIME_OPTIONS.map((timeOption) => (
                <option key={timeOption.value} value={timeOption.value}>
                  {timeOption.label}
                </option>
              ))}
            </Select>
            <Select
              id="assign-shift-ends"
              label="Ends"
              isRequired
              {...formik.getFieldProps("endMinutes")}
              error={errorOf("endMinutes")}
            >
              {SHIFT_TIME_OPTIONS.map((timeOption) => (
                <option key={timeOption.value} value={timeOption.value}>
                  {timeOption.label}
                </option>
              ))}
            </Select>
          </div>

          {isChanging ? null : (
            <Select
              id="assign-shift-repeat"
              label="Repeat"
              isRequired
              {...formik.getFieldProps("repeat")}
              error={errorOf("repeat")}
            >
              {REPEAT_OPTIONS.map((repeatOption) => (
                <option key={repeatOption.value} value={repeatOption.value}>
                  {repeatOption.label}
                </option>
              ))}
            </Select>
          )}

          <Checkbox
            id="assign-shift-notify-now"
            label={
              chosenFirstName ? `Text ${chosenFirstName} now` : "Text them now"
            }
            checked={formik.values.notifyNow}
            onChange={(changeEvent) =>
              void formik.setFieldValue("notifyNow", changeEvent.target.checked)
            }
          />

          {refusalMessage ? (
            <Callout variant="danger">
              <span role="alert">{refusalMessage}</span>
            </Callout>
          ) : null}

          <Callout variant="info" icon={DevicePhoneMobileIcon}>
            {chosenFirstName || "The guard"} sees this shift the next time they
            sign in on {gatePhonePhrase(gateName)}.
          </Callout>
        </form>
      )}
    </Drawer>
  );
};

export default AssignShiftDrawer;
