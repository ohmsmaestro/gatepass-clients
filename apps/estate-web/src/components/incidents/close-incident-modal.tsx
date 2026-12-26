/** 170 · Gate 1 — close incident (WebCloseIncident.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import type { ApiError } from "@/api/client/request";
import { closeIncidentApi } from "@/api/incidents";
import type {
  IncidentCloseResponse,
  IncidentDetail,
} from "@/api/interfaces/incidents";
import { useRequest } from "@/components/hooks/use-request";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Checkbox from "@/components/ui/checkbox";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Textarea } from "@/components/ui/textarea";
import {
  CLOSING_NOTE_MAXIMUM_LENGTH,
  type CloseIncidentValues,
  INCIDENT_OUTCOME_OPTIONS,
  REPORT_NUMBER_MAXIMUM_LENGTH,
  closeIncidentSchema,
} from "@/schema/incident";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { isIncidentOpen } from "@/utils/functions/incidents";
import { track } from "@/utils/functions/track";

const FORM_ID = "close-incident-form";

const INITIAL_VALUES: CloseIncidentValues = {
  outcome: "HANDLED_ON_SITE",
  reportNumber: "",
  closingNote: "",
  closeLinked: true,
};

/** The words for a close the platform refused or cannot make yet. */
function closeErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  // The platform does not close incidents yet.
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "Closing an incident isn’t available yet.";
  }
  return error.message;
}

interface CloseIncidentModalProps {
  isOpen: boolean;
  incident: IncidentDetail;
  onClose: () => void;
  /** Closed, or kept open as watching when the outcome is "Still a risk". */
  onClosed: (closeResponse: IncidentCloseResponse) => void;
  /** Someone else closed it first: the modal closes and the page is read again. */
  onAlreadyClosed: () => void;
}

/**
 * `/incidents/:incidentId?modal=close`: closes the incident with an
 * outcome and a note; everyone who was alerted is told. "Police or
 * LASEMA called" asks for the report number (not designed). "Still a
 * risk" does not close: the incident stays open as watching and the
 * button reads "Keep watching". A linked incident that is still open can
 * be closed with the same note.
 */
const CloseIncidentModal = ({
  isOpen,
  incident,
  onClose,
  onClosed,
  onAlreadyClosed,
}: CloseIncidentModalProps) => {
  const closeRequest = useRequest(closeIncidentApi);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const openLinkedIncident =
    incident.linkedIncident && isIncidentOpen(incident.linkedIncident.status)
      ? incident.linkedIncident
      : null;

  const formik = useFormik<CloseIncidentValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: closeIncidentSchema,
    async onSubmit(values, { resetForm, setErrors }) {
      setSubmitError(null);
      const isKeptOpen = values.outcome === "STILL_A_RISK";
      const [closeResponse, error] = await closeRequest.makeRequest({
        incidentId: incident.id,
        outcome: values.outcome,
        reportNumber:
          values.outcome === "AUTHORITIES_CALLED"
            ? values.reportNumber.trim()
            : null,
        closingNote: values.closingNote.trim(),
        closeLinked:
          !isKeptOpen && openLinkedIncident !== null && values.closeLinked,
      });
      if (error) {
        if (error.code === "INCIDENT_ALREADY_CLOSED") {
          resetForm();
          onAlreadyClosed();
          return;
        }
        const fieldErrors = fieldErrorsOf(error);
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          return;
        }
        setSubmitError(closeErrorMessage(error));
        return;
      }
      if (!isKeptOpen) {
        track("incident_closed", {
          category: incident.category,
          outcome: values.outcome,
          linked: openLinkedIncident !== null && values.closeLinked,
        });
      }
      resetForm();
      onClosed(closeResponse);
    },
  });

  function closeModal() {
    formik.resetForm();
    setSubmitError(null);
    onClose();
  }

  const isKeptOpen = formik.values.outcome === "STILL_A_RISK";

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Close this incident?"
      description="Everyone who was alerted is told it’s closed."
      dimensions="xl580"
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
            isLoading={closeRequest.isLoading}
          >
            {isKeptOpen ? "Keep watching" : "Close incident"}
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
        {submitError ? <Callout variant="danger">{submitError}</Callout> : null}
        <RadioCardGroup
          label="Outcome"
          isRequired
          variant="grid"
          value={formik.values.outcome}
          onChange={(chosenOutcome) =>
            void formik.setFieldValue("outcome", chosenOutcome)
          }
          options={INCIDENT_OUTCOME_OPTIONS}
          error={formik.touched.outcome ? formik.errors.outcome : undefined}
        />
        {formik.values.outcome === "AUTHORITIES_CALLED" ? (
          <Input
            id="close-incident-report-number"
            dimension="md"
            label="Report number"
            isRequired
            maxLength={REPORT_NUMBER_MAXIMUM_LENGTH}
            {...formik.getFieldProps("reportNumber")}
            error={
              formik.touched.reportNumber
                ? formik.errors.reportNumber
                : undefined
            }
          />
        ) : null}
        <Textarea
          id="close-incident-note"
          label="Closing note"
          isRequired
          maxLength={CLOSING_NOTE_MAXIMUM_LENGTH}
          {...formik.getFieldProps("closingNote")}
          error={
            formik.touched.closingNote ? formik.errors.closingNote : undefined
          }
        />
        {openLinkedIncident && !isKeptOpen ? (
          <Checkbox
            id="close-incident-linked"
            label={`Also close the linked incident ${openLinkedIncident.reference}`}
            checked={formik.values.closeLinked}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "closeLinked",
                changeEvent.target.checked,
              )
            }
          />
        ) : null}
      </form>
    </Modal>
  );
};

export default CloseIncidentModal;
