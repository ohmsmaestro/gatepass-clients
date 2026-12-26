/** 174 · Guards & gates — add guard (WebAddGuard.dc.html) */
import { CalendarDaysIcon } from "@heroicons/react/24/outline";
import {
  formatNationalPhoneInput,
  normalizeNigerianPhone,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect } from "react";
import { createGuardApi, getGuardApi, updateGuardApi } from "@/api/guards";
import type { Guard, GuardCreateResponse } from "@/api/interfaces/guards";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Drawer } from "@/components/ui/drawer";
import { ErrorState } from "@/components/ui/error-state";
import Input from "@/components/ui/input";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import EstateContext from "@/context/estate-context";
import {
  ALL_GATES_OPTION,
  GUARD_ROLE_OPTIONS,
  type GuardFormValues,
  MAXIMUM_AGENCY_LENGTH,
  guardSchema,
} from "@/schema/guard";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  STALE_VERSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import { ALL_GATES_LABEL } from "@/utils/functions/guards";
import { track } from "@/utils/functions/track";

const FORM_ID = "guard-form";
const NATIONAL_PREFIX = "+234";

const EMPTY_VALUES: GuardFormValues = {
  firstName: "",
  lastName: "",
  phone: "",
  usualGateId: "",
  role: "GUARD",
  guarantorOrAgency: "",
};

/** The platform's field names as the form calls them. */
const SERVER_FIELD_NAMES = {
  agencyName: "guarantorOrAgency",
  guarantor: "guarantorOrAgency",
};

function valuesOf(guard: Guard): GuardFormValues {
  return {
    firstName: guard.firstName,
    lastName: guard.lastName,
    phone: formatNationalPhoneInput(guard.phone.replace(NATIONAL_PREFIX, "")),
    usualGateId: guard.usualGateId ?? ALL_GATES_OPTION,
    role: guard.role,
    guarantorOrAgency: guard.agencyName ?? guard.guarantor ?? "",
  };
}

interface AddGuardDrawerProps {
  isOpen: boolean;
  /** Set to edit that guard ("Edit guard", not designed); `null` adds one. */
  editedGuardId: string | null;
  onClose: () => void;
  /** A guard was added: the response carries the one-time setup code. */
  onAdded: (createResponse: GuardCreateResponse) => void;
  /** An edited guard was saved. */
  onSaved: (savedGuard: Guard) => void;
}

/**
 * `/guards?drawer=add-guard`: the estate adds its guards; they never
 * register themselves. The platform texts the new guard a setup code and
 * the guard creates their own PIN on a gate phone. A security lead covers
 * all gates, so the usual gate becomes optional for that role. Shifts are
 * not set here. The same drawer edits a guard (`?drawer=edit-guard`), with
 * the phone number read-only.
 */
const AddGuardDrawer = ({
  isOpen,
  editedGuardId,
  onClose,
  onAdded,
  onSaved,
}: AddGuardDrawerProps) => {
  const { gates } = EstateContext.useContainer();
  const createRequest = useRequest(createGuardApi);
  const updateRequest = useRequest(updateGuardApi);
  const isEditing = editedGuardId !== null;
  const editedGuardRequest = useFetcher(
    getGuardApi,
    { guardId: isOpen ? (editedGuardId ?? "") : "", tab: "OVERVIEW" as const },
    ["guardId"],
  );
  const editedGuard =
    isEditing && editedGuardRequest.response?.guard.id === editedGuardId
      ? editedGuardRequest.response.guard
      : null;

  const ensureGates = gates.ensure;
  useEffect(() => {
    if (isOpen) {
      ensureGates();
    }
  }, [isOpen, ensureGates]);

  const formik = useFormik<GuardFormValues>({
    initialValues: editedGuard ? valuesOf(editedGuard) : EMPTY_VALUES,
    enableReinitialize: true,
    validationSchema: guardSchema,
    async onSubmit(values, formikHelpers) {
      const phone = normalizeNigerianPhone(values.phone);
      if (!phone) {
        formikHelpers.setFieldError(
          "phone",
          "Enter a valid Nigerian mobile number",
        );
        return;
      }
      const guarantorOrAgency = values.guarantorOrAgency.trim();
      const personFields = {
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        usualGateId: values.usualGateId || null,
        role: values.role,
      };
      // One free-text field (estate PRD OQ-32), kept under the agency name.
      const agencyFields = {
        agencyName: guarantorOrAgency || null,
        agencyRef: null,
        guarantor: null,
      };
      // An edit that leaves the field alone keeps the agency reference too.
      const isAgencyUnchanged =
        editedGuard !== null &&
        guarantorOrAgency === valuesOf(editedGuard).guarantorOrAgency;

      const [savedResponse, error] = editedGuard
        ? await updateRequest.makeRequest({
            guardId: editedGuard.id,
            version: editedGuard.version,
            ...personFields,
            ...(isAgencyUnchanged ? {} : agencyFields),
          })
        : await createRequest.makeRequest({
            ...personFields,
            ...agencyFields,
            phone,
          });

      if (error) {
        if (error.code === "GUARD_PHONE_IN_USE") {
          formikHelpers.setFieldError(
            "phone",
            "A guard with this number already exists.",
          );
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(fieldErrorsOf(error, SERVER_FIELD_NAMES));
          return;
        }
        if (isStaleVersionError(error)) {
          NotifyError(STALE_VERSION_MESSAGE);
          void editedGuardRequest.makeRequest();
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }

      formikHelpers.resetForm();
      if ("setupCode" in savedResponse) {
        track("guard_added", { role: values.role });
        onAdded(savedResponse);
      } else {
        NotifySuccess(`${savedResponse.name} saved`);
        onSaved(savedResponse);
      }
    },
  });

  useUnsavedChanges(isOpen && formik.dirty);

  function closeDrawer() {
    formik.resetForm();
    onClose();
  }

  function errorOf(fieldName: keyof GuardFormValues): string | undefined {
    return formik.touched[fieldName] || formik.submitCount > 0
      ? formik.errors[fieldName]
      : undefined;
  }

  const isSecurityLead = formik.values.role === "SECURITY_LEAD";
  const isSaving = createRequest.isLoading || updateRequest.isLoading;
  const activeGates = (gates.value ?? []).filter(
    (gate) => gate.status === "ACTIVE" || gate.id === formik.values.usualGateId,
  );
  const isLoadingGuard = isEditing && !editedGuard;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={closeDrawer}
      title={isEditing ? "Edit guard" : "Add a guard"}
      description={
        isEditing
          ? undefined
          : "They sign in on the gate phone with a PIN they create"
      }
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeDrawer}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={isSaving}
            disabled={isLoadingGuard}
          >
            {isEditing ? "Save changes" : "Add guard"}
          </Button>
        </>
      }
    >
      {isLoadingGuard ? (
        editedGuardRequest.error ? (
          <ErrorState
            message={
              editedGuardRequest.error.status === 404
                ? "This guard no longer exists."
                : "We couldn’t load this guard."
            }
            onRetry={() => void editedGuardRequest.makeRequest()}
            traceId={editedGuardRequest.error.traceId}
          />
        ) : (
          <SkeletonRows rows={6} label="Loading the guard" />
        )
      ) : (
        <form
          id={FORM_ID}
          onSubmit={formik.handleSubmit}
          className="flex flex-col gap-4"
          noValidate
        >
          <div className="grid grid-cols-2 gap-3">
            <Input
              id="guard-first-name"
              type="text"
              label="First name"
              dimension="md"
              isRequired
              autoComplete="off"
              {...formik.getFieldProps("firstName")}
              error={errorOf("firstName")}
            />
            <Input
              id="guard-last-name"
              type="text"
              label="Last name"
              dimension="md"
              isRequired
              autoComplete="off"
              {...formik.getFieldProps("lastName")}
              error={errorOf("lastName")}
            />
          </div>
          <Input
            id="guard-phone"
            type="tel"
            label="Phone number"
            dimension="md"
            prefix={NATIONAL_PREFIX}
            inputMode="tel"
            autoComplete="off"
            isRequired
            disabled={isEditing}
            helperText={
              isEditing
                ? "A guard’s number can’t be changed here. Remove the guard and add them again with the new number."
                : "We text a setup code here. It’s also how the gate calls them."
            }
            {...formik.getFieldProps("phone")}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "phone",
                formatNationalPhoneInput(changeEvent.target.value),
              )
            }
            error={errorOf("phone")}
          />
          <Select
            id="guard-usual-gate"
            label="Usual gate"
            isRequired={!isSecurityLead}
            isOptional={isSecurityLead}
            disabled={gates.value === null}
            {...formik.getFieldProps("usualGateId")}
            error={errorOf("usualGateId")}
          >
            <option value={ALL_GATES_OPTION}>
              {gates.value === null
                ? "Loading gates…"
                : isSecurityLead
                  ? ALL_GATES_LABEL
                  : "Choose a gate"}
            </option>
            {activeGates.map((gate) => (
              <option key={gate.id} value={gate.id}>
                {gate.name}
              </option>
            ))}
          </Select>
          <RadioCardGroup
            label="Role"
            isRequired
            value={formik.values.role}
            onChange={(role) => void formik.setFieldValue("role", role)}
            options={GUARD_ROLE_OPTIONS}
            error={errorOf("role")}
          />
          <Input
            id="guard-guarantor-or-agency"
            type="text"
            label="Guarantor or agency"
            dimension="md"
            isOptional
            autoComplete="off"
            maxLength={MAXIMUM_AGENCY_LENGTH}
            {...formik.getFieldProps("guarantorOrAgency")}
            error={errorOf("guarantorOrAgency")}
          />
          <Callout variant="info" icon={CalendarDaysIcon}>
            Shifts are set in the Shift roster. Guards see their shift when they
            sign in, but can’t change it.
          </Callout>
        </form>
      )}
    </Drawer>
  );
};

export default AddGuardDrawer;
