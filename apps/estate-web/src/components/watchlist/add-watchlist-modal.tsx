/** 167 · Watchlist — ban a visitor (WebBanVisitor.dc.html) */
import {
  formatNationalPhoneInput,
  normalizeNigerianPhone,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useMemo, useState } from "react";
import type { ApiError } from "@/api/client/request";
import { getVisitApi } from "@/api/gate";
import { getIncidentApi, getIncidentsApi } from "@/api/incidents";
import { createWatchlistEntryApi } from "@/api/watchlist";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import { NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  NIGERIAN_PLATE_PATTERN,
  WATCHLIST_ACTION_OPTIONS,
  WATCHLIST_LASTS_OPTIONS,
  WATCHLIST_NAME_MAXIMUM_LENGTH,
  WATCHLIST_PLATE_MAXIMUM_LENGTH,
  WATCHLIST_REASON_MAXIMUM_LENGTH,
  type WatchlistFormValues,
  watchlistSchema,
} from "@/schema/watchlist";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  normalizePlate,
  watchlistLastsLabel,
} from "@/utils/functions/watchlist";
import { track } from "@/utils/functions/track";

const FORM_ID = "add-watchlist-form";
const NO_INCIDENT = "";

const EMPTY_VALUES: WatchlistFormValues = {
  nameOrDescription: "",
  phone: "",
  plate: "",
  incidentId: NO_INCIDENT,
  reason: "",
  action: "STOP",
  lasts: "DAYS_30",
};

/** The words for an entry the platform refused or cannot add yet. */
function addErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  if (error.code === "WATCHLIST_NEEDS_IDENTIFIER") {
    return "Add a phone number or a plate, or a fuller description, so guards can tell who this is.";
  }
  // The platform does not hold a watchlist yet.
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "The watchlist isn’t available yet.";
  }
  return error.message;
}

interface AddWatchlistModalProps {
  isOpen: boolean;
  /** `?visitId=`: the form starts with that visitor's name and plate. */
  visitId: string | null;
  /** `?incidentId=`: the form starts with who was involved, linked to it. */
  incidentId: string | null;
  onClose: () => void;
  /** The entry is on the list: the list is read again. */
  onAdded: () => void;
}

/**
 * `/watchlist?modal=add`: adds a person or a vehicle guards must stop or
 * be warned about. Opened from the page's header it is empty; from a
 * visit it starts with the visitor's name and plate; from an incident
 * with who was involved and the incident linked. The reason is shown to
 * guards word for word.
 */
const AddWatchlistModal = ({
  isOpen,
  visitId,
  incidentId,
  onClose,
  onAdded,
}: AddWatchlistModalProps) => {
  const createRequest = useRequest(createWatchlistEntryApi);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const visitRequest = useFetcher(
    getVisitApi,
    { visitId: isOpen ? (visitId ?? "") : "" },
    ["visitId"],
  );
  const incidentRequest = useFetcher(
    getIncidentApi,
    { incidentId: isOpen ? (incidentId ?? "") : "" },
    ["incidentId"],
  );
  /** Open incidents, for the "Linked incident" picker. */
  const openIncidentsRequest = useFetcher(
    getIncidentsApi,
    {
      tab: "OPEN" as const,
      category: "" as const,
      range: "THIS_YEAR" as const,
      search: "",
      page: isOpen ? 1 : 0,
    },
    ["page"],
  );

  const prefillVisit =
    visitId && visitRequest.response?.id === visitId
      ? visitRequest.response
      : undefined;
  const prefillIncident =
    incidentId && incidentRequest.response?.id === incidentId
      ? incidentRequest.response
      : undefined;

  const initialValues = useMemo((): WatchlistFormValues => {
    if (prefillIncident) {
      return {
        ...EMPTY_VALUES,
        nameOrDescription: prefillIncident.involved ?? "",
        incidentId: prefillIncident.id,
      };
    }
    if (prefillVisit) {
      return {
        ...EMPTY_VALUES,
        nameOrDescription: prefillVisit.visitor,
        plate: prefillVisit.vehicle?.plate ?? "",
      };
    }
    return EMPTY_VALUES;
  }, [prefillIncident, prefillVisit]);

  const formik = useFormik<WatchlistFormValues>({
    initialValues,
    enableReinitialize: true,
    validationSchema: watchlistSchema,
    async onSubmit(values, { resetForm, setErrors }) {
      setSubmitError(null);
      const plate = normalizePlate(values.plate);
      const [, error] = await createRequest.makeRequest({
        nameOrDescription: values.nameOrDescription.trim(),
        phone: values.phone.trim()
          ? normalizeNigerianPhone(values.phone)
          : null,
        plate: plate || null,
        incidentId: values.incidentId || null,
        reason: values.reason.trim(),
        action: values.action,
        lasts: values.lasts,
      });
      if (error) {
        const fieldErrors = fieldErrorsOf(error);
        if (Object.keys(fieldErrors).length > 0) {
          setErrors(fieldErrors);
          return;
        }
        setSubmitError(addErrorMessage(error));
        return;
      }
      track("watchlist_added", {
        action: values.action,
        lasts: values.lasts,
        source: incidentId ? "INCIDENT" : visitId ? "VISIT" : "DIRECT",
        hasPhone: values.phone.trim() !== "",
        hasPlate: plate !== "",
      });
      NotifySuccess(
        "Added to the watchlist · gate phones updated within a minute",
      );
      resetForm();
      onAdded();
    },
  });

  function closeModal() {
    formik.resetForm();
    setSubmitError(null);
    onClose();
  }

  const incidentOptions = useMemo(() => {
    const options = (openIncidentsRequest.response?.items ?? []).map(
      (incidentRow) => ({
        value: incidentRow.id,
        label: `${incidentRow.reference} · ${incidentRow.title}`,
      }),
    );
    if (
      prefillIncident &&
      !options.some((option) => option.value === prefillIncident.id)
    ) {
      options.unshift({
        value: prefillIncident.id,
        label: `${prefillIncident.reference} · ${prefillIncident.typeLabel}`,
      });
    }
    return options;
  }, [openIncidentsRequest.response, prefillIncident]);

  const enteredPlate = normalizePlate(formik.values.plate);
  const isPlateUnusual =
    enteredPlate !== "" && !NIGERIAN_PLATE_PATTERN.test(enteredPlate);

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Add to the watchlist"
      description="Guards on every gate phone get this within a minute, even if they’re offline later."
      dimensions="xl580"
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
            isLoading={createRequest.isLoading}
          >
            Add to watchlist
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
        <div className="grid grid-cols-2 gap-4">
          <Input
            id="watchlist-name"
            dimension="md"
            label="Name or description"
            isRequired
            maxLength={WATCHLIST_NAME_MAXIMUM_LENGTH}
            {...formik.getFieldProps("nameOrDescription")}
            error={
              formik.touched.nameOrDescription
                ? formik.errors.nameOrDescription
                : undefined
            }
          />
          <Input
            id="watchlist-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            dimension="md"
            label="Phone"
            isOptional
            prefix="+234"
            name="phone"
            value={formik.values.phone}
            onBlur={formik.handleBlur}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "phone",
                formatNationalPhoneInput(changeEvent.target.value),
              )
            }
            error={formik.touched.phone ? formik.errors.phone : undefined}
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Input
            id="watchlist-plate"
            dimension="md"
            label="Plate"
            isOptional
            maxLength={WATCHLIST_PLATE_MAXIMUM_LENGTH}
            name="plate"
            value={formik.values.plate}
            onBlur={formik.handleBlur}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "plate",
                changeEvent.target.value.toUpperCase(),
              )
            }
            error={formik.touched.plate ? formik.errors.plate : undefined}
            helperText={
              isPlateUnusual
                ? "Plates usually read like LND 482 KJ. Check it before you add."
                : undefined
            }
          />
          <Select
            id="watchlist-incident"
            label="Linked incident"
            isOptional
            {...formik.getFieldProps("incidentId")}
          >
            <option value={NO_INCIDENT}>No linked incident</option>
            {incidentOptions.map((incidentOption) => (
              <option key={incidentOption.value} value={incidentOption.value}>
                {incidentOption.label}
              </option>
            ))}
          </Select>
        </div>
        <Textarea
          id="watchlist-reason"
          label="Reason guards will see"
          isRequired
          maxLength={WATCHLIST_REASON_MAXIMUM_LENGTH}
          {...formik.getFieldProps("reason")}
          error={formik.touched.reason ? formik.errors.reason : undefined}
        />
        <RadioCardGroup
          label="At the gate"
          variant="row"
          value={formik.values.action}
          onChange={(chosenAction) =>
            void formik.setFieldValue("action", chosenAction)
          }
          options={WATCHLIST_ACTION_OPTIONS}
        />
        <Select
          id="watchlist-lasts"
          label="Lasts"
          isRequired
          {...formik.getFieldProps("lasts")}
          error={formik.touched.lasts ? formik.errors.lasts : undefined}
        >
          {WATCHLIST_LASTS_OPTIONS.map((lastsOption) => (
            <option key={lastsOption} value={lastsOption}>
              {watchlistLastsLabel(lastsOption)}
            </option>
          ))}
        </Select>
      </form>
    </Modal>
  );
};

export default AddWatchlistModal;
