/** not designed: "Log an incident" on 168 · Incidents (WebIncidents.dc.html) (estate PRD 6.5). */
import { useFormik } from "formik";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ApiError } from "@/api/client/request";
import { createIncidentApi } from "@/api/incidents";
import type { Incident } from "@/api/interfaces/incidents";
import { useRequest } from "@/components/hooks/use-request";
import { NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import EstateContext from "@/context/estate-context";
import {
  INCIDENT_DETAILS_MAXIMUM_LENGTH,
  INCIDENT_TITLE_MAXIMUM_LENGTH,
  LOGGED_CATEGORY_OPTIONS,
  LOGGED_CATEGORY_TYPES,
  type LogIncidentValues,
  logIncidentSchema,
} from "@/schema/incident";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { useIncidentOwners } from "./use-incident-owners";
import { track } from "@/utils/functions/track";

const FORM_ID = "log-incident-form";
const NO_CHOICE = "";

const INITIAL_VALUES: LogIncidentValues = {
  category: "GATE",
  title: "",
  details: "",
  gateId: NO_CHOICE,
  ownerUserId: NO_CHOICE,
};

/** The words for an incident the platform refused or cannot log yet. */
function logErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  // The platform does not take incidents from the console yet.
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "Logging an incident isn’t available yet.";
  }
  return error.message;
}

interface LogIncidentModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The incident exists: its page opens. */
  onLogged: (loggedIncident: Incident) => void;
}

/**
 * `/incidents?modal=log`: logs a gate, visit or estate incident from the
 * console. It starts open; where it happened and who owns it are
 * optional. An emergency alert cannot be logged here: those are raised on
 * the gate phones. The platform takes one text, so what happened is sent
 * as its first line and the details after it.
 */
const LogIncidentModal = ({
  isOpen,
  onClose,
  onLogged,
}: LogIncidentModalProps) => {
  const { gates } = EstateContext.useContainer();
  const createRequest = useRequest(createIncidentApi);
  const ownerOptions = useIncidentOwners(isOpen);
  const [submitError, setSubmitError] = useState<string | null>(null);
  /** One key per opened form, so a repeated submit logs one incident. */
  const idempotencyKey = useRef(crypto.randomUUID());

  const ensureGates = gates.ensure;
  useEffect(() => {
    if (isOpen) {
      ensureGates();
    }
  }, [isOpen, ensureGates]);

  const activeGates = useMemo(
    () => (gates.value ?? []).filter((gate) => gate.status === "ACTIVE"),
    [gates.value],
  );

  const formik = useFormik<LogIncidentValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: logIncidentSchema,
    async onSubmit(values, { resetForm, setErrors }) {
      setSubmitError(null);
      const title = values.title.trim();
      const details = values.details.trim();
      const [loggedIncident, error] = await createRequest.makeRequest({
        idempotencyKey: idempotencyKey.current,
        category: values.category,
        type: LOGGED_CATEGORY_TYPES[values.category],
        gateId: values.gateId || null,
        description: details ? `${title}\n${details}` : title,
        ownerUserId: values.ownerUserId || null,
      });
      if (error) {
        const fieldErrors = fieldErrorsOf(error, { description: "title" });
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          return;
        }
        setSubmitError(logErrorMessage(error));
        return;
      }
      track("incident_logged", { category: values.category });
      NotifySuccess(`${loggedIncident.reference} logged`);
      resetForm();
      idempotencyKey.current = crypto.randomUUID();
      onLogged(loggedIncident);
    },
  });

  function closeModal() {
    formik.resetForm();
    setSubmitError(null);
    idempotencyKey.current = crypto.randomUUID();
    onClose();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Log an incident"
      description="Emergency alerts come from the gate phones and can’t be logged here."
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
            isLoading={createRequest.isLoading}
          >
            Log incident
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
          label="Type"
          isRequired
          variant="row"
          value={formik.values.category}
          onChange={(chosenCategory) =>
            void formik.setFieldValue("category", chosenCategory)
          }
          options={LOGGED_CATEGORY_OPTIONS}
          error={formik.touched.category ? formik.errors.category : undefined}
        />
        <Input
          id="log-incident-title"
          dimension="md"
          label="What happened"
          isRequired
          maxLength={INCIDENT_TITLE_MAXIMUM_LENGTH}
          {...formik.getFieldProps("title")}
          error={formik.touched.title ? formik.errors.title : undefined}
        />
        <Textarea
          id="log-incident-details"
          label="Details"
          isOptional
          maxLength={INCIDENT_DETAILS_MAXIMUM_LENGTH}
          {...formik.getFieldProps("details")}
          error={formik.touched.details ? formik.errors.details : undefined}
        />
        <div className="grid grid-cols-2 gap-4">
          <Select
            id="log-incident-gate"
            label="Where"
            isOptional
            {...formik.getFieldProps("gateId")}
          >
            <option value={NO_CHOICE}>Not at a gate</option>
            {activeGates.map((gate) => (
              <option key={gate.id} value={gate.id}>
                {gate.name}
              </option>
            ))}
          </Select>
          {ownerOptions.length > 0 ? (
            <Select
              id="log-incident-owner"
              label="Owner"
              isOptional
              {...formik.getFieldProps("ownerUserId")}
            >
              <option value={NO_CHOICE}>Unassigned</option>
              {ownerOptions.map((ownerOption) => (
                <option key={ownerOption.userId} value={ownerOption.userId}>
                  {ownerOption.name}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
      </form>
    </Modal>
  );
};

export default LogIncidentModal;
