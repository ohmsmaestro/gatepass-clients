/** 193 · Q1 2027 — levy detail (WebLevyDetail.dc.html): "Change due date" (modal not designed). */
import { todayDayKey } from "@gatepass/core";
import { useFormik } from "formik";
import type { Levy } from "@/api/interfaces/levies";
import { updateLevyDueDateApi } from "@/api/levies";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { KeyValueList } from "@/components/ui/key-value-list";
import { Modal } from "@/components/ui/modal";
import { type ChangeDueDateValues, changeDueDateSchema } from "@/schema/levy";
import {
  NO_PERMISSION_MESSAGE,
  STALE_VERSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import {
  formatDayKeyLong,
  reminderScheduleText,
} from "@/utils/functions/levies";
import { track } from "@/utils/functions/track";

const FORM_ID = "change-due-date-form";

interface ChangeDueDateModalProps {
  isOpen: boolean;
  levy: Levy;
  onClose: () => void;
  /** The date was saved, or the bill changed under the modal: read it again. */
  onChanged: () => void;
}

/**
 * `/levies/:levyId?modal=due-date`: the bill's current due date and a new
 * one, today or later. The automatic reminders move with it. `If-Match`
 * carries the bill's version; a bill that has since been paid in full
 * cannot move (`LEVY_COMPLETE`).
 */
const ChangeDueDateModal = ({
  isOpen,
  levy,
  onClose,
  onChanged,
}: ChangeDueDateModalProps) => {
  const updateRequest = useRequest(updateLevyDueDateApi);

  const formik = useFormik<ChangeDueDateValues>({
    initialValues: { dueOn: "" },
    validationSchema: changeDueDateSchema,
    async onSubmit(values, formikHelpers) {
      const [changedLevy, error] = await updateRequest.makeRequest({
        levyId: levy.id,
        version: levy.version,
        dueOn: values.dueOn,
      });
      if (error) {
        if (error.code === "LEVY_DUE_DATE_PAST") {
          formikHelpers.setFieldError(
            "dueOn",
            "The due date must be today or later",
          );
          return;
        }
        if (error.code === "LEVY_COMPLETE") {
          NotifyError("This bill is complete.");
          closeModal();
          onChanged();
          return;
        }
        if (isStaleVersionError(error)) {
          NotifyError(STALE_VERSION_MESSAGE);
          onChanged();
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }
      track("levy_due_date_changed", {
        scope: levy.scope,
        units: levy.unitsBilled,
      });
      // The answer names the reminder days that follow from the new date.
      const reminderDates = changedLevy.reminderDates ?? [];
      NotifySuccess(
        reminderDates.length > 0
          ? `Due date changed to ${formatDayKeyLong(values.dueOn)} · reminders ${reminderScheduleText(reminderDates)}`
          : `Due date changed to ${formatDayKeyLong(values.dueOn)}`,
      );
      closeModal();
      onChanged();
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
      title="Change the due date"
      description={levy.name}
      dimensions="lg"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={updateRequest.isLoading}
          >
            Save date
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
        <KeyValueList
          variant="panel"
          items={[
            { label: "Current due date", value: formatDayKeyLong(levy.dueOn) },
          ]}
        />
        <Input
          id="change-due-date-new"
          type="date"
          label="New due date"
          dimension="md"
          min={todayDayKey()}
          isRequired
          {...formik.getFieldProps("dueOn")}
          error={
            formik.touched.dueOn || formik.submitCount > 0
              ? formik.errors.dueOn
              : undefined
          }
        />
        <Callout variant="info">
          Reminders move with it: 7 days before, on the day, then weekly.
        </Callout>
      </form>
    </Modal>
  );
};

export default ChangeDueDateModal;
