/** 156 · Register your estate (WebRequestAccess.dc.html) */
import { MapPinIcon } from "@heroicons/react/24/outline";
import {
  formatNationalPhoneInput,
  normalizeNigerianPhone,
} from "@gatepass/core";
import { useFormik } from "formik";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ApiError } from "@/api/client/request";
import type { RequesterRole } from "@/api/interfaces/public";
import { createEstateRequestApi } from "@/api/public";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import type { RegisterReceivedLocationState } from "@/components/auth/auth-navigation-state";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import CaptchaWidget, {
  IS_CAPTCHA_CONFIGURED,
} from "@/components/auth/captcha-widget";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Stepper } from "@/components/ui/stepper";
import {
  REQUESTER_ROLE_OPTIONS,
  estateRequestSchema,
} from "@/schema/estate-request";
import {
  fieldErrorsOf,
  rateLimitMessage,
  readErrorText,
} from "@/utils/functions/api-error";
import { bucketOfCount } from "@/utils/functions/analytics-buckets";
import { track } from "@/utils/functions/track";

/** Progress only: the form is one page (estate PRD, OQ-04). */
const REGISTRATION_STEPS = ["Estate", "You", "Done"] as const;
const EDITING_STEP_INDEX = 0;
const SENDING_STEP_INDEX = 1;

const TWO_COLUMN_ROW_CLASSES = "grid grid-cols-1 gap-4 min-[520px]:grid-cols-2";

interface EstateRequestFormValues {
  estateName: string;
  units: string;
  address: string;
  associationName: string;
  rcNumber: string;
  requesterName: string;
  requesterRole: RequesterRole | "";
  workEmail: string;
  phone: string;
}

const INITIAL_VALUES: EstateRequestFormValues = {
  estateName: "",
  units: "",
  address: "",
  associationName: "",
  rcNumber: "",
  requesterName: "",
  requesterRole: "",
  workEmail: "",
  phone: "",
};

function duplicateRequestMessage(error: ApiError): string {
  const existingReference = readErrorText(error, "reference");
  return existingReference
    ? `We already have a request for this estate or email. Reference ${existingReference}.`
    : "We already have a request for this estate or email.";
}

const Register = () => {
  useDocumentTitle("Register your estate");
  const navigate = useNavigate();
  const estateRequest = useRequest(createEstateRequestApi);
  const [captchaToken, setCaptchaToken] = useState("");
  /** A captcha token works once; a new attempt gets a new widget. */
  const [captchaAttempt, setCaptchaAttempt] = useState(0);
  const [duplicateMessage, setDuplicateMessage] = useState<string | null>(null);

  function showRequestError(error: ApiError) {
    setCaptchaToken("");
    setCaptchaAttempt((currentAttempt) => currentAttempt + 1);

    switch (error.code) {
      case "ESTATE_REQUEST_DUPLICATE":
        setDuplicateMessage(duplicateRequestMessage(error));
        return;
      case "VALIDATION_FAILED": {
        const fieldErrors = fieldErrorsOf(error);
        if (Object.keys(fieldErrors).length > 0) {
          formik.setErrors(fieldErrors);
          return;
        }
        NotifyError(error.message);
        return;
      }
      case "CAPTCHA_FAILED":
        NotifyError("We couldn’t check that you’re a person. Try again.");
        return;
      case "RATE_LIMITED":
        NotifyError(rateLimitMessage(error));
        return;
      default:
        NotifyError(error.message);
    }
  }

  const formik = useFormik({
    initialValues: INITIAL_VALUES,
    validationSchema: estateRequestSchema,
    async onSubmit(values) {
      setDuplicateMessage(null);
      const validRequest = estateRequestSchema.cast(values);
      const phone = normalizeNigerianPhone(values.phone);
      if (phone === null || values.requesterRole === "") {
        return;
      }
      const rcNumber = validRequest.rcNumber?.toUpperCase();

      const [requestResponse, error] = await estateRequest.makeRequest({
        estateName: validRequest.estateName,
        units: validRequest.units,
        address: validRequest.address,
        associationName: validRequest.associationName,
        ...(rcNumber ? { rcNumber } : {}),
        requesterName: validRequest.requesterName,
        requesterRole: values.requesterRole,
        workEmail: validRequest.workEmail,
        phone,
        // Sending the form is the agreement the legal note describes.
        acceptEstateTerms: true,
        captchaToken,
      });
      if (error) {
        showRequestError(error);
        return;
      }

      track("estate_request_submitted", {
        units: bucketOfCount(validRequest.units),
      });
      const receivedState: RegisterReceivedLocationState = {
        reference: requestResponse.reference,
        callbackPhoneMasked: requestResponse.callbackPhoneMasked,
        requesterName: validRequest.requesterName,
        estateName: validRequest.estateName,
        units: validRequest.units,
        phone,
      };
      navigate("/register/received", { replace: true, state: receivedState });
    },
  });

  function errorOf(fieldName: keyof EstateRequestFormValues) {
    return formik.touched[fieldName] ? formik.errors[fieldName] : undefined;
  }

  const isWaitingForCaptcha = IS_CAPTCHA_CONFIGURED && captchaToken === "";

  return (
    <AuthColumn dimension="xl">
      <BackToSignIn />
      <AuthHeading title="Register your estate">
        Estates join directly. We check every request, usually within one
        working day.
      </AuthHeading>

      <Stepper
        steps={REGISTRATION_STEPS}
        activeStepIndex={
          formik.isSubmitting ? SENDING_STEP_INDEX : EDITING_STEP_INDEX
        }
      />

      {duplicateMessage ? (
        <Callout variant="warning">{duplicateMessage}</Callout>
      ) : null}

      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-[1fr_140px]">
          <Input
            id="estateName"
            label="Estate name"
            dimension="md"
            autoComplete="organization"
            autoFocus
            isRequired
            {...formik.getFieldProps("estateName")}
            error={errorOf("estateName")}
          />
          <Input
            id="units"
            label="Units"
            dimension="md"
            inputMode="numeric"
            isRequired
            {...formik.getFieldProps("units")}
            error={errorOf("units")}
          />
        </div>

        <Input
          id="address"
          label="Address"
          dimension="md"
          autoComplete="street-address"
          isRequired
          {...formik.getFieldProps("address")}
          error={errorOf("address")}
          rightSlot={() => (
            <span className="pointer-events-none inline-flex h-7 w-7 items-center justify-center text-content-muted">
              <MapPinIcon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        />

        <div className={TWO_COLUMN_ROW_CLASSES}>
          <Input
            id="associationName"
            label="Residents’ association"
            dimension="md"
            isRequired
            {...formik.getFieldProps("associationName")}
            error={errorOf("associationName")}
          />
          <Input
            id="rcNumber"
            label="CAC / RC number"
            dimension="md"
            isOptional
            {...formik.getFieldProps("rcNumber")}
            error={errorOf("rcNumber")}
          />
        </div>

        <div className={TWO_COLUMN_ROW_CLASSES}>
          <Input
            id="requesterName"
            label="Your name"
            dimension="md"
            autoComplete="name"
            isRequired
            {...formik.getFieldProps("requesterName")}
            error={errorOf("requesterName")}
          />
          <Select
            id="requesterRole"
            label="Your role"
            isRequired
            {...formik.getFieldProps("requesterRole")}
            error={errorOf("requesterRole")}
          >
            <option value="" disabled>
              Choose your role
            </option>
            {REQUESTER_ROLE_OPTIONS.map((roleOption) => (
              <option key={roleOption.value} value={roleOption.value}>
                {roleOption.label}
              </option>
            ))}
          </Select>
        </div>

        <div className={TWO_COLUMN_ROW_CLASSES}>
          <Input
            id="workEmail"
            type="email"
            label="Work email"
            dimension="md"
            autoComplete="email"
            isRequired
            {...formik.getFieldProps("workEmail")}
            error={errorOf("workEmail")}
          />
          <Input
            id="phone"
            type="tel"
            label="Phone"
            dimension="md"
            prefix="+234"
            inputMode="tel"
            autoComplete="tel-national"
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

        <CaptchaWidget key={captchaAttempt} onTokenChange={setCaptchaToken} />

        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty) || isWaitingForCaptcha}
        >
          Send request
        </Button>
      </form>

      <p className="text-sm text-content-muted">
        By sending, you confirm you can act for this estate and agree to the{" "}
        <a
          href="/legal/estate-terms"
          target="_blank"
          rel="noreferrer"
          className="rounded-xs font-semibold text-content-secondary underline hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          Estate terms
        </a>
        . Data is stored in Nigeria under the NDPA 2023.
      </p>
    </AuthColumn>
  );
};

export default Register;
