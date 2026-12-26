/** 191 · Adaeze Obi — suspend access (WebSuspendAccess.dc.html) */
import { PauseIcon } from "@heroicons/react/24/outline";
import { addDaysToDayKey, firstNameOf, todayDayKey } from "@gatepass/core";
import { useFormik } from "formik";
import type { ApiError } from "@/api/client/request";
import type { ResidentTenant } from "@/api/interfaces/residents";
import { pauseGateAccessApi } from "@/api/residents";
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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  PAUSE_NOTE_MAXIMUM_LENGTH,
  PAUSE_UNTIL_OPTIONS,
  type PauseAccessValues,
  SUSPENSION_REASON_OPTIONS,
  pauseAccessSchema,
} from "@/schema/resident";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  accessPausedMessage,
  pauseConsequenceText,
  pauseUntilTimestamp,
  unitLabelAsDrawn,
} from "@/utils/functions/residents";
import { track } from "@/utils/functions/track";

const FORM_ID = "pause-access-form";

const INITIAL_VALUES: PauseAccessValues = {
  reason: "ESTATE_RULES_BREACH",
  note: "",
  until: "UNTIL_LIFTED",
  untilDate: "",
  notifyLandlord: true,
};

/** The words for a pause the platform refused or cannot make yet. */
function pauseErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  // The platform does not pause gate access yet.
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "Pausing gate access isn’t available yet.";
  }
  return error.message;
}

interface PauseAccessModalProps {
  isOpen: boolean;
  tenant: ResidentTenant;
  /** Passes that stop working; left out of the sentence while not known. */
  activePasses: number | undefined;
  onClose: () => void;
  /** The household is paused: the page is read again in its paused state. */
  onPaused: () => void;
  /** Someone else paused it first: the modal closes and the page is read again. */
  onAlreadyPaused: () => void;
}

/**
 * `?modal=pause`: pauses a household's gate access with a reason, a note
 * for the tenant (and the landlord, when ticked) and how long it lasts.
 * Passes are suspended, not revoked, and the residents still come home.
 */
const PauseAccessModal = ({
  isOpen,
  tenant,
  activePasses,
  onClose,
  onPaused,
  onAlreadyPaused,
}: PauseAccessModalProps) => {
  const pauseRequest = useRequest(pauseGateAccessApi);
  const tenantFirstName = firstNameOf(tenant.name);
  const unitLabel = unitLabelAsDrawn(tenant.unitLabel);

  const formik = useFormik<PauseAccessValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: pauseAccessSchema,
    async onSubmit(values, { resetForm }) {
      const [pauseResponse, error] = await pauseRequest.makeRequest({
        unitId: tenant.unitId,
        reason: values.reason,
        note: values.note.trim(),
        until: pauseUntilTimestamp(values.until, values.untilDate),
        notifyLandlord: tenant.landlordName ? values.notifyLandlord : false,
      });
      if (error) {
        if (error.code === "ACCESS_ALREADY_PAUSED") {
          NotifyWarning(`Gate access for ${unitLabel} was already paused.`);
          resetForm();
          onAlreadyPaused();
          return;
        }
        NotifyError(pauseErrorMessage(error));
        return;
      }
      track("access_paused", {
        reason: values.reason,
        until: values.until,
        notifyLandlord: tenant.landlordName ? values.notifyLandlord : false,
      });
      NotifySuccess(
        accessPausedMessage(tenant.unitLabel, pauseResponse.passesAffected),
      );
      resetForm();
      onPaused();
    },
  });

  function closeModal() {
    formik.resetForm();
    onClose();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title={`Pause gate access for ${unitLabel}?`}
      description={pauseConsequenceText(tenant.name, activePasses)}
      dimensions="lg540"
      icon={<PauseIcon className="h-6 w-6" aria-hidden="true" />}
      iconTone="danger"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="danger"
            dimension="md"
            isLoading={pauseRequest.isLoading}
          >
            Pause access
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={formik.handleSubmit}
        noValidate
        className="space-y-4"
      >
        <Select
          id="pause-access-reason"
          label="Reason"
          isRequired
          {...formik.getFieldProps("reason")}
          error={formik.touched.reason ? formik.errors.reason : undefined}
        >
          {SUSPENSION_REASON_OPTIONS.map((reasonOption) => (
            <option key={reasonOption.value} value={reasonOption.value}>
              {reasonOption.label}
            </option>
          ))}
        </Select>
        <Textarea
          id="pause-access-note"
          label={
            tenant.landlordName
              ? `Note for ${tenantFirstName} and the landlord`
              : `Note for ${tenantFirstName}`
          }
          isRequired
          maxLength={PAUSE_NOTE_MAXIMUM_LENGTH}
          {...formik.getFieldProps("note")}
          error={formik.touched.note ? formik.errors.note : undefined}
        />
        <Select
          id="pause-access-until"
          label="Until"
          isRequired
          {...formik.getFieldProps("until")}
          error={formik.touched.until ? formik.errors.until : undefined}
        >
          {PAUSE_UNTIL_OPTIONS.map((untilOption) => (
            <option key={untilOption.value} value={untilOption.value}>
              {untilOption.label}
            </option>
          ))}
        </Select>
        {formik.values.until === "PICK_A_DATE" ? (
          <Input
            id="pause-access-until-date"
            type="date"
            dimension="md"
            label="Last day of the pause"
            isRequired
            min={addDaysToDayKey(todayDayKey(), 1)}
            {...formik.getFieldProps("untilDate")}
            error={
              formik.touched.untilDate ? formik.errors.untilDate : undefined
            }
          />
        ) : null}
        {tenant.landlordName ? (
          <Checkbox
            id="pause-access-notify-landlord"
            label={`Tell ${tenant.landlordName} (landlord)`}
            checked={formik.values.notifyLandlord}
            onChange={(event) =>
              void formik.setFieldValue("notifyLandlord", event.target.checked)
            }
          />
        ) : null}
      </form>
    </Modal>
  );
};

export default PauseAccessModal;
