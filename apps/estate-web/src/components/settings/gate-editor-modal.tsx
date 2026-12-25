/** not designed: gate editor, opened from 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import type { Gate, GateTraffic } from "@/api/interfaces/settings";
import { createGateApi, updateGateApi } from "@/api/settings";
import { useRequest } from "@/components/hooks/use-request";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Checkbox from "@/components/ui/checkbox";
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

interface GateFormValues {
  name: string;
  descriptor: string;
  traffic: GateTraffic | "";
  openMode: GateOpenMode;
  opensAt: string;
  closesAt: string;
  openDays: number[];
}

function initialValuesOf(gate: Gate | null): GateFormValues {
  return {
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
  const [isConfirmingArchive, setIsConfirmingArchive] = useState(false);

  const formik = useFormik<GateFormValues>({
    initialValues: initialValuesOf(gate),
    enableReinitialize: true,
    validationSchema: gateSchema,
    async onSubmit(values, formikHelpers) {
      if (values.traffic === "") {
        return;
      }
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

      const [savedGate, error] = gate
        ? await updateGateRequest.makeRequest({
            gateId: gate.id,
            version: gate.version,
            ...gateRequest,
          })
        : await createGateRequest.makeRequest(gateRequest);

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

  const isSaving = createGateRequest.isLoading || updateGateRequest.isLoading;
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
      </form>
    </Modal>
  );
};

export default GateEditorModal;
