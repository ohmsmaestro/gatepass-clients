/** 187 · Landlords — invite landlord (WebInviteLandlord.dc.html) */
import {
  firstNameOf,
  formatNationalPhoneInput,
  normalizeNigerianPhone,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import type { LandlordInvite } from "@/api/interfaces/landlords";
import { createLandlordInviteApi } from "@/api/landlords";
import { getUnitApi } from "@/api/units";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { inviteLandlordSchema } from "@/schema/landlord";
import { fieldErrorsOf, readErrorTextList } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { joinWithAnd } from "@/utils/functions/people";
import MessagePreview from "./message-preview";
import UnitPicker, { type PickedUnit } from "./unit-picker";
import { track } from "@/utils/functions/track";

const FORM_ID = "invite-landlord-form";

interface InviteLandlordValues {
  fullName: string;
  phone: string;
  unitIds: string[];
  email: string;
}

const INITIAL_VALUES: InviteLandlordValues = {
  fullName: "",
  phone: "",
  unitIds: [],
  email: "",
};

/** What 188 · Landlords — invite sent shows; held in memory only. */
export interface SentLandlordInvite {
  fullName: string;
  /** E.164, as sent. */
  phone: string;
  units: PickedUnit[];
  invite: LandlordInvite;
}

interface InviteLandlordModalProps {
  isOpen: boolean;
  estateName: string;
  /** Units chosen before the modal opened (`&unitId=…`, once per unit). */
  prefilledUnitIds: string[];
  onClose: () => void;
  onInvited: (sentInvite: SentLandlordInvite) => void;
}

/**
 * `/landlords?modal=invite`: name, phone, the units they own and an
 * optional email. The landlord gets a WhatsApp and SMS link that expires
 * in 7 days. The request carries an `Idempotency-Key`, so a repeated click
 * or retry never sends two invites.
 */
const InviteLandlordModal = ({
  isOpen,
  estateName,
  prefilledUnitIds,
  onClose,
  onInvited,
}: InviteLandlordModalProps) => {
  const inviteRequest = useRequest(createLandlordInviteApi);
  const [pickedUnits, setPickedUnits] = useState<PickedUnit[]>([]);
  const idempotencyKey = useRef(crypto.randomUUID());

  const formik = useFormik<InviteLandlordValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: inviteLandlordSchema,
    async onSubmit(values, formikHelpers) {
      const phone = normalizeNigerianPhone(values.phone);
      if (!phone) {
        formikHelpers.setFieldError(
          "phone",
          "Enter a valid Nigerian mobile number",
        );
        return;
      }
      const fullName = values.fullName.trim();
      const email = values.email.trim().toLowerCase();
      const [inviteResponse, error] = await inviteRequest.makeRequest({
        idempotencyKey: idempotencyKey.current,
        fullName,
        phone,
        unitIds: values.unitIds,
        ...(email ? { email } : {}),
      });

      if (error) {
        // An answered request used its key up; a corrected form is a new one.
        if (error.status) {
          idempotencyKey.current = crypto.randomUUID();
        }
        const firstName = firstNameOf(fullName);
        if (error.code === "UNIT_HAS_LANDLORD") {
          const ownedUnits = readErrorTextList(error, "units");
          formikHelpers.setFieldError(
            "unitIds",
            ownedUnits.length > 0
              ? `${joinWithAnd(ownedUnits)} already ${ownedUnits.length === 1 ? "has" : "have"} a landlord.`
              : "This unit already has a landlord.",
          );
          return;
        }
        if (error.code === "INVITE_ALREADY_WAITING") {
          formikHelpers.setFieldError(
            "phone",
            `${firstName} already has an invite waiting.`,
          );
          return;
        }
        if (error.code === "INVALID_STATE_TRANSITION") {
          formikHelpers.setFieldError(
            "phone",
            "A landlord with this number has already joined.",
          );
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(fieldErrorsOf(error));
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }

      track("landlord_invited", { units: values.unitIds.length });
      const sentUnits = pickedUnits;
      idempotencyKey.current = crypto.randomUUID();
      formikHelpers.resetForm();
      setPickedUnits([]);
      onInvited({
        fullName,
        phone,
        units: sentUnits,
        invite: inviteResponse.invite,
      });
    },
  });

  useUnsavedChanges(isOpen && formik.dirty);

  /* Units named in the address bar are read and put in the picker. */
  const prefilledUnitKey = prefilledUnitIds.join(",");
  const setFieldValue = formik.setFieldValue;
  useEffect(() => {
    if (!isOpen || prefilledUnitKey === "") {
      return undefined;
    }
    let isCurrent = true;
    void Promise.all(
      prefilledUnitKey.split(",").map((unitId) => getUnitApi({ unitId })),
    ).then((unitResults) => {
      if (!isCurrent) {
        return;
      }
      const prefilledUnits = unitResults.flatMap(([unitDetail]) =>
        // A unit that already has a landlord is not offered.
        unitDetail && unitDetail.people.landlord === null
          ? [
              {
                id: unitDetail.unit.id,
                label: unitDetail.unit.label,
                street: unitDetail.unit.street,
              },
            ]
          : [],
      );
      setPickedUnits(prefilledUnits);
      void setFieldValue(
        "unitIds",
        prefilledUnits.map((prefilledUnit) => prefilledUnit.id),
        false,
      );
    });
    return () => {
      isCurrent = false;
    };
  }, [isOpen, prefilledUnitKey, setFieldValue]);

  function closeModal() {
    formik.resetForm();
    setPickedUnits([]);
    onClose();
  }

  function changePickedUnits(chosenUnits: PickedUnit[]) {
    setPickedUnits(chosenUnits);
    void formik.setFieldValue(
      "unitIds",
      chosenUnits.map((chosenUnit) => chosenUnit.id),
    );
  }

  function errorOf(fieldName: keyof InviteLandlordValues): string | undefined {
    const fieldError = formik.errors[fieldName];
    return (formik.touched[fieldName] || formik.submitCount > 0) &&
      typeof fieldError === "string"
      ? fieldError
      : undefined;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Invite a landlord"
      description={`They get a WhatsApp and SMS link to join ${estateName} on Gatepass.`}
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
            isLoading={inviteRequest.isLoading}
          >
            Send invite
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
        <div className="grid grid-cols-2 gap-4">
          <Input
            id="invite-landlord-full-name"
            type="text"
            label="Full name"
            dimension="md"
            autoComplete="off"
            isRequired
            {...formik.getFieldProps("fullName")}
            error={errorOf("fullName")}
          />
          <Input
            id="invite-landlord-phone"
            type="tel"
            label="Phone number"
            dimension="md"
            prefix="+234"
            inputMode="tel"
            autoComplete="off"
            isRequired
            {...formik.getFieldProps("phone")}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "phone",
                formatNationalPhoneInput(changeEvent.target.value),
              )
            }
            error={errorOf("phone")}
          />
        </div>
        <UnitPicker
          id="invite-landlord-units"
          isActive={isOpen}
          pickedUnits={pickedUnits}
          onChange={changePickedUnits}
          onBlur={() => void formik.setFieldTouched("unitIds", true)}
          error={errorOf("unitIds")}
        />
        <Input
          id="invite-landlord-email"
          type="email"
          label="Email"
          dimension="md"
          autoComplete="off"
          isOptional
          {...formik.getFieldProps("email")}
          error={errorOf("email")}
        />
        <MessagePreview
          fullName={formik.values.fullName}
          estateName={estateName}
          unitLabels={pickedUnits.map((pickedUnit) => pickedUnit.label)}
        />
      </form>
    </Modal>
  );
};

export default InviteLandlordModal;
