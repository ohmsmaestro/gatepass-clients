/** not designed: gate editor, opened from 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { PlusIcon } from "@heroicons/react/20/solid";
import { TrashIcon } from "@heroicons/react/24/outline";
import { type FormikErrors, useFormik } from "formik";
import isEqual from "lodash/isEqual";
import { useMemo, useState } from "react";
import type { ShiftTemplate } from "@/api/interfaces/roster";
import type { Gate, GateTraffic } from "@/api/interfaces/settings";
import { getShiftTemplatesApi, replaceShiftTemplatesApi } from "@/api/roster";
import { createGateApi, updateGateApi } from "@/api/settings";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Checkbox from "@/components/ui/checkbox";
import IconButton from "@/components/ui/icon-button";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import {
  GATE_OPEN_MODE_OPTIONS,
  GATE_TRAFFIC_OPTIONS,
  GATE_WEEKDAYS,
  type GateOpenMode,
  gateSchema,
} from "@/schema/estate";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import { TIME_OPTIONS, toHoursAndMinutes } from "@/utils/functions/local-time";
import {
  STALE_VERSION_MESSAGE,
  isStaleVersionError,
} from "@/utils/functions/conflict";

const FORM_ID = "gate-editor-form";
const DEFAULT_OPENS_AT = "06:00";
const DEFAULT_CLOSES_AT = "22:00";
const EVERY_DAY = GATE_WEEKDAYS.map((weekday) => weekday.isoDay);
const DEFAULT_SHIFT_STARTS_AT = "07:00";
const DEFAULT_SHIFT_ENDS_AT = "19:00";

/** One row of the "Shifts" list: a shift pattern of this gate. */
interface GateShiftValues {
  /** Absent on a row added here; the platform gives it an id. */
  id?: string;
  name: string;
  startsAt: string;
  endsAt: string;
  /** Not edited here: kept as it was, or the gate's open days for a new row. */
  daysOfWeek: number[];
}

interface GateFormValues {
  name: string;
  descriptor: string;
  traffic: GateTraffic | "";
  openMode: GateOpenMode;
  opensAt: string;
  closesAt: string;
  openDays: number[];
  shifts: GateShiftValues[];
}

function shiftValuesOf(
  gate: Gate | null,
  shiftTemplates: ShiftTemplate[],
): GateShiftValues[] {
  if (!gate) {
    return [];
  }
  return shiftTemplates
    .filter((shiftTemplate) => shiftTemplate.gateId === gate.id)
    .map((shiftTemplate) => ({
      id: shiftTemplate.id,
      name: shiftTemplate.name,
      startsAt: toHoursAndMinutes(
        shiftTemplate.startsAt,
        DEFAULT_SHIFT_STARTS_AT,
      ),
      endsAt: toHoursAndMinutes(shiftTemplate.endsAt, DEFAULT_SHIFT_ENDS_AT),
      daysOfWeek: shiftTemplate.daysOfWeek,
    }));
}

function initialValuesOf(
  gate: Gate | null,
  shiftTemplates: ShiftTemplate[],
): GateFormValues {
  return {
    shifts: shiftValuesOf(gate, shiftTemplates),
    name: gate?.name ?? "",
    descriptor: gate?.descriptor ?? "",
    traffic: gate?.traffic ?? "",
    openMode: gate && !gate.open24h ? "SET_HOURS" : "ALL_DAY",
    opensAt: toHoursAndMinutes(gate?.opensAt ?? null, DEFAULT_OPENS_AT),
    closesAt: toHoursAndMinutes(gate?.closesAt ?? null, DEFAULT_CLOSES_AT),
    openDays: gate?.openDays.length ? gate.openDays : EVERY_DAY,
  };
}

interface GateEditorModalProps {
  isOpen: boolean;
  /** The gate being edited; `null` adds a gate. */
  gate: Gate | null;
  onClose: () => void;
  /** The gate was created or saved: the list is read again. */
  onSaved: () => void;
  /** Someone else changed the gate: the list is read again, the form reloads. */
  onStale: () => void;
}

/**
 * `?modal=gate&gateId=…` (or `gateId=new`): "Edit Gate 2" / "Add a gate".
 * The enrolled phone is not edited here; enrolment lives on Guards & gates.
 * A gate with no enrolled phone can be archived (it is never deleted).
 */
const GateEditorModal = ({
  isOpen,
  gate,
  onClose,
  onSaved,
  onStale,
}: GateEditorModalProps) => {
  const createGateRequest = useRequest(createGateApi);
  const updateGateRequest = useRequest(updateGateApi);
  const archiveGateRequest = useRequest(updateGateApi);
  const replaceShiftsRequest = useRequest(replaceShiftTemplatesApi);
  const [isConfirmingArchive, setIsConfirmingArchive] = useState(false);

  // The shift patterns of every gate: `PUT` replaces the whole list, so
  // the other gates' patterns are sent back unchanged with this gate's.
  const shiftTemplatesRequest = useFetcher(
    getShiftTemplatesApi,
    { isEditorOpen: isOpen },
    ["isEditorOpen"],
  );
  const shiftTemplates = shiftTemplatesRequest.response;
  const initialValues = useMemo(
    () => initialValuesOf(gate, shiftTemplates ?? []),
    [gate, shiftTemplates],
  );

  /**
   * Sends every gate's patterns with this gate's rows in place of the
   * ones it had. Answers whether the shifts were saved.
   */
  async function saveShifts(
    gateId: string,
    shifts: GateShiftValues[],
    gateOpenDays: number[],
  ): Promise<boolean> {
    if (!shiftTemplates) {
      return false;
    }
    const otherGatesTemplates = shiftTemplates.filter(
      (shiftTemplate) => shiftTemplate.gateId !== gateId,
    );
    const thisGateTemplates = shifts.map((shift): ShiftTemplate => ({
      ...(shift.id ? { id: shift.id } : {}),
      gateId,
      name: shift.name.trim(),
      startsAt: shift.startsAt,
      endsAt: shift.endsAt,
      daysOfWeek: shift.daysOfWeek.length ? shift.daysOfWeek : gateOpenDays,
    }));
    const [, error] = await replaceShiftsRequest.makeRequest([
      ...otherGatesTemplates,
      ...thisGateTemplates,
    ]);
    return error === null;
  }

  const formik = useFormik<GateFormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema: gateSchema,
    async onSubmit(values, formikHelpers) {
      if (values.traffic === "") {
        return;
      }
      const { shifts, ...gateValues } = values;
      const { shifts: initialShifts, ...initialGateValues } = initialValues;
      const haveGateFieldsChanged = !isEqual(gateValues, initialGateValues);
      const haveShiftsChanged = !isEqual(shifts, initialShifts);
      const isOpenAllDay = values.openMode === "ALL_DAY";
      const gateRequest = {
        name: values.name.trim(),
        descriptor: values.descriptor.trim() || null,
        traffic: values.traffic,
        open24h: isOpenAllDay,
        opensAt: isOpenAllDay ? null : values.opensAt,
        closesAt: isOpenAllDay ? null : values.closesAt,
        openDays: isOpenAllDay
          ? EVERY_DAY
          : [...values.openDays].sort(
              (firstDay, secondDay) => firstDay - secondDay,
            ),
      };

      // A gate whose own fields did not change is not sent again: only
      // its shifts are.
      const [savedGate, error] = !gate
        ? await createGateRequest.makeRequest(gateRequest)
        : haveGateFieldsChanged
          ? await updateGateRequest.makeRequest({
              gateId: gate.id,
              version: gate.version,
              ...gateRequest,
            })
          : ([gate, null] as const);

      if (error) {
        if (error.code === "GATE_NAME_TAKEN") {
          formikHelpers.setFieldError(
            "name",
            "A gate with this name already exists.",
          );
          return;
        }
        if (isStaleVersionError(error)) {
          NotifyWarning(STALE_VERSION_MESSAGE);
          onStale();
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(fieldErrorsOf(error));
          return;
        }
        NotifyError(error.message);
        return;
      }

      if (haveShiftsChanged) {
        const areShiftsSaved = await saveShifts(
          savedGate.id,
          shifts,
          gateRequest.openDays,
        );
        if (!areShiftsSaved) {
          // The gate itself is saved: the editor closes on the saved gate
          // so a second "Save" cannot create it twice.
          NotifyError(
            // Proposed copy
            `${savedGate.name} is saved, but its shifts are not. Open the gate and try again.`,
          );
          formikHelpers.resetForm();
          onSaved();
          return;
        }
        void shiftTemplatesRequest.makeRequest();
      }

      NotifySuccess(
        gate ? `${savedGate.name} saved` : `${savedGate.name} added`,
      );
      formikHelpers.resetForm();
      onSaved();
    },
  });

  function closeEditor() {
    formik.resetForm();
    setIsConfirmingArchive(false);
    onClose();
  }

  /** Gates are archived, never deleted, and only while no phone is enrolled. */
  async function archiveGate() {
    if (!gate) {
      return;
    }
    const [, error] = await archiveGateRequest.makeRequest({
      gateId: gate.id,
      version: gate.version,
      status: "ARCHIVED",
    });
    if (error) {
      setIsConfirmingArchive(false);
      if (isStaleVersionError(error)) {
        NotifyWarning(STALE_VERSION_MESSAGE);
        onStale();
        return;
      }
      NotifyError(error.message);
      return;
    }
    NotifySuccess(`${gate.name} archived`);
    formik.resetForm();
    setIsConfirmingArchive(false);
    onSaved();
  }

  function toggleOpenDay(isoDay: number, isChosen: boolean) {
    const chosenDays = isChosen
      ? [...formik.values.openDays, isoDay]
      : formik.values.openDays.filter((openDay) => openDay !== isoDay);
    void formik.setFieldValue("openDays", chosenDays);
  }

  function addShift() {
    const hasSetHoursNow = formik.values.openMode === "SET_HOURS";
    const newShift: GateShiftValues = {
      name: "",
      startsAt: DEFAULT_SHIFT_STARTS_AT,
      endsAt: DEFAULT_SHIFT_ENDS_AT,
      daysOfWeek: hasSetHoursNow ? formik.values.openDays : EVERY_DAY,
    };
    void formik.setFieldValue("shifts", [...formik.values.shifts, newShift]);
  }

  function removeShift(removedIndex: number) {
    void formik.setFieldValue(
      "shifts",
      formik.values.shifts.filter(
        (_shift, shiftIndex) => shiftIndex !== removedIndex,
      ),
    );
    // The rows after the removed one move up: their touched marks would
    // otherwise point at the wrong row.
    void formik.setFieldTouched("shifts", false, false);
  }

  /** The message of one field of one shift row, once it was touched. */
  function shiftFieldError(
    shiftIndex: number,
    fieldName: "name" | "startsAt" | "endsAt",
  ): string | undefined {
    const rowErrors = Array.isArray(formik.errors.shifts)
      ? (formik.errors.shifts[shiftIndex] as
          FormikErrors<GateShiftValues> | undefined)
      : undefined;
    const rowTouched = Array.isArray(formik.touched.shifts)
      ? formik.touched.shifts[shiftIndex]
      : undefined;
    const isTouched =
      Boolean(rowTouched?.[fieldName]) || formik.submitCount > 0;
    return isTouched ? rowErrors?.[fieldName] : undefined;
  }

  /** A message about the list as a whole: two shifts with one name. */
  const shiftListError =
    typeof formik.errors.shifts === "string" ? formik.errors.shifts : undefined;

  const isSaving =
    createGateRequest.isLoading ||
    updateGateRequest.isLoading ||
    replaceShiftsRequest.isLoading;
  const hasSetHours = formik.values.openMode === "SET_HOURS";
  const openDaysError =
    formik.submitCount > 0 && typeof formik.errors.openDays === "string"
      ? formik.errors.openDays
      : undefined;

  const canArchive = gate !== null && gate.device === null;

  if (gate && isConfirmingArchive) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={closeEditor}
        title={`Archive ${gate.name}?`}
        description="It leaves the gates list and guards can no longer be posted to it. Its past activity stays in the records."
        dimensions="md"
        footer={
          <>
            <Button
              variant="outline"
              dimension="md"
              onClick={() => setIsConfirmingArchive(false)}
            >
              Keep {gate.name}
            </Button>
            <Button
              variant="danger"
              dimension="md"
              isLoading={archiveGateRequest.isLoading}
              onClick={archiveGate}
            >
              Archive
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeEditor}
      title={gate ? `Edit ${gate.name}` : "Add a gate"}
      description="Each gate has opening hours and one enrolled phone."
      dimensions="xl"
      footer={
        <>
          {canArchive ? (
            <Button
              variant="ghost-danger"
              dimension="md"
              className="mr-auto"
              onClick={() => setIsConfirmingArchive(true)}
            >
              Archive gate
            </Button>
          ) : null}
          <Button variant="outline" dimension="md" onClick={closeEditor}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={isSaving}
            disabled={!(formik.isValid && formik.dirty)}
          >
            {gate ? "Save gate" : "Add gate"}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <Input
          id="gate-name"
          type="text"
          label="Name"
          dimension="md"
          isRequired
          {...formik.getFieldProps("name")}
          error={formik.touched.name ? formik.errors.name : undefined}
        />
        <Input
          id="gate-descriptor"
          type="text"
          label="Description"
          dimension="md"
          isOptional
          placeholder="Back road"
          {...formik.getFieldProps("descriptor")}
          error={
            formik.touched.descriptor ? formik.errors.descriptor : undefined
          }
        />
        <RadioCardGroup
          label="For"
          isRequired
          variant="row"
          value={formik.values.traffic}
          onChange={(traffic) => void formik.setFieldValue("traffic", traffic)}
          options={GATE_TRAFFIC_OPTIONS}
          error={formik.submitCount > 0 ? formik.errors.traffic : undefined}
        />
        <RadioCardGroup
          label="Open"
          isRequired
          variant="row"
          value={formik.values.openMode}
          onChange={(openMode) =>
            void formik.setFieldValue("openMode", openMode)
          }
          options={GATE_OPEN_MODE_OPTIONS}
        />
        {hasSetHours ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <Select
                id="gate-opens-at"
                label="Opens"
                isRequired
                {...formik.getFieldProps("opensAt")}
                error={
                  formik.touched.opensAt ? formik.errors.opensAt : undefined
                }
              >
                {TIME_OPTIONS.map((timeOption) => (
                  <option key={timeOption.value} value={timeOption.value}>
                    {timeOption.label}
                  </option>
                ))}
              </Select>
              <Select
                id="gate-closes-at"
                label="Closes"
                isRequired
                {...formik.getFieldProps("closesAt")}
                error={
                  formik.touched.closesAt ? formik.errors.closesAt : undefined
                }
              >
                {TIME_OPTIONS.map((timeOption) => (
                  <option key={timeOption.value} value={timeOption.value}>
                    {timeOption.label}
                  </option>
                ))}
              </Select>
            </div>
            <fieldset>
              <legend className="text-sm font-semibold text-content-label">
                Days
              </legend>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {GATE_WEEKDAYS.map((weekday) => (
                  <Checkbox
                    key={weekday.isoDay}
                    id={`gate-open-day-${weekday.isoDay}`}
                    label={weekday.label}
                    checked={formik.values.openDays.includes(weekday.isoDay)}
                    onChange={(event) =>
                      toggleOpenDay(weekday.isoDay, event.target.checked)
                    }
                  />
                ))}
              </div>
              {openDaysError ? (
                <p role="alert" className="mt-1.5 text-sm text-danger-fg">
                  {openDaysError}
                </p>
              ) : null}
            </fieldset>
          </>
        ) : null}

        <fieldset>
          <legend className="text-sm font-semibold text-content-label">
            Shifts
          </legend>
          {/* Proposed copy */}
          <p className="mt-1 text-sm text-content-muted">
            The shifts guards are rostered on at this gate.
          </p>
          {shiftTemplates === undefined ? (
            <p className="mt-2 text-sm text-content-secondary" role="status">
              {shiftTemplatesRequest.error
                ? // Proposed copy
                  "We couldn’t load the shifts. Close this and try again to change them."
                : // Proposed copy
                  "Loading the shifts…"}
            </p>
          ) : (
            <>
              {formik.values.shifts.length > 0 ? (
                <div className="mt-2 flex flex-col gap-2">
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_120px_120px_32px] gap-2 text-tiny text-content-muted"
                    aria-hidden="true"
                  >
                    <span>Name</span>
                    <span>Starts</span>
                    <span>Ends</span>
                    <span />
                  </div>
                  {formik.values.shifts.map((shift, shiftIndex) => {
                    const rowKey = shift.id ?? `new-${shiftIndex}`;
                    const rowError =
                      shiftFieldError(shiftIndex, "name") ??
                      shiftFieldError(shiftIndex, "startsAt") ??
                      shiftFieldError(shiftIndex, "endsAt");
                    return (
                      <div key={rowKey}>
                        <div className="grid grid-cols-[minmax(0,1fr)_120px_120px_32px] items-center gap-2">
                          <Input
                            id={`gate-shift-name-${shiftIndex}`}
                            type="text"
                            dimension="md"
                            aria-label={`Shift ${shiftIndex + 1} name`}
                            placeholder="Day"
                            variant={
                              shiftFieldError(shiftIndex, "name")
                                ? "danger"
                                : "primary"
                            }
                            {...formik.getFieldProps(
                              `shifts.${shiftIndex}.name`,
                            )}
                          />
                          <Select
                            id={`gate-shift-starts-${shiftIndex}`}
                            label={`Shift ${shiftIndex + 1} starts`}
                            isLabelHidden
                            {...formik.getFieldProps(
                              `shifts.${shiftIndex}.startsAt`,
                            )}
                          >
                            {TIME_OPTIONS.map((timeOption) => (
                              <option
                                key={timeOption.value}
                                value={timeOption.value}
                              >
                                {timeOption.label}
                              </option>
                            ))}
                          </Select>
                          <Select
                            id={`gate-shift-ends-${shiftIndex}`}
                            label={`Shift ${shiftIndex + 1} ends`}
                            isLabelHidden
                            variant={
                              shiftFieldError(shiftIndex, "endsAt")
                                ? "danger"
                                : "primary"
                            }
                            {...formik.getFieldProps(
                              `shifts.${shiftIndex}.endsAt`,
                            )}
                          >
                            {TIME_OPTIONS.map((timeOption) => (
                              <option
                                key={timeOption.value}
                                value={timeOption.value}
                              >
                                {timeOption.label}
                              </option>
                            ))}
                          </Select>
                          <IconButton
                            aria-label={`Remove shift ${shiftIndex + 1}`}
                            onClick={() => removeShift(shiftIndex)}
                          >
                            <TrashIcon className="h-4 w-4" aria-hidden="true" />
                          </IconButton>
                        </div>
                        {rowError ? (
                          <p
                            role="alert"
                            className="mt-1.5 text-sm text-danger-fg"
                          >
                            {rowError}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                // Proposed copy
                <p className="mt-2 text-sm text-content-secondary">
                  No shifts yet.
                </p>
              )}
              {shiftListError ? (
                <p role="alert" className="mt-1.5 text-sm text-danger-fg">
                  {shiftListError}
                </p>
              ) : null}
              <Button
                variant="outline"
                dimension="sm"
                className="mt-3"
                onClick={addShift}
                leftSlot={() => (
                  <PlusIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Add a shift
              </Button>
            </>
          )}
        </fieldset>
      </form>
    </Modal>
  );
};

export default GateEditorModal;
