/** 203 · Settings — My account (WebAccount.dc.html) */
import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { useFormik } from "formik";
import { type ChangeEvent, useRef } from "react";
import {
  getSignedInDevicesApi,
  updateAccountApi,
  uploadProfilePhotoApi,
} from "@/api/account";
import type { CurrentUser } from "@/api/interfaces/auth";
import LeaveGuard from "@/components/guards/leave-guard";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import ChangePasswordModal from "@/components/settings/change-password-modal";
import SessionsCard from "@/components/settings/sessions-card";
import SettingsActions from "@/components/settings/settings-actions";
import SettingsSection from "@/components/settings/settings-section";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import { Avatar } from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import Input from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import AuthContext from "@/context/auth-context";
import {
  PROFILE_PHOTO_MAXIMUM_BYTES,
  PROFILE_PHOTO_TYPES,
  accountProfileSchema,
} from "@/schema/account";
import { timeAgoLabel } from "@/utils/functions/activity";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import { formatPhone } from "@/utils/functions/format";
import { roleLabel } from "@/utils/functions/status";
import { changedFieldNames } from "@/utils/functions/analytics-buckets";
import { track } from "@/utils/functions/track";

const FORM_ID = "account-profile-form";
const CHANGE_PASSWORD_MODAL = "change-password";
const SIGN_OUT_PANEL = "sign-out";
const COUNTRY_PREFIX = "+234";

function fullNameOf(user: CurrentUser): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

/** "+234 809 114 2200" → "809 114 2200", for the field behind the +234 box. */
function nationalPhoneOf(phone: string | undefined): string {
  return phone ? formatPhone(phone).replace(`${COUNTRY_PREFIX} `, "") : "";
}

/** "Changed 3 months ago"; a change made today reads "Changed today". */
function passwordAgeLabel(passwordChangedAt: string): string {
  const passwordAge = timeAgoLabel(passwordChangedAt);
  return passwordAge === "now" || passwordAge === "today"
    ? "Changed today"
    : `Changed ${passwordAge}`;
}

/**
 * The signed-in user's own profile, password, sessions and sign-out. Open
 * to every role. The phone that receives the sign-in codes and the role
 * are read-only here.
 */
const SettingsAccount = () => {
  const { user, membership, refreshSession } = AuthContext.useContainer();
  const modal = useOverlay("modal");
  const panel = useOverlay("panel");
  const devicesRequest = useFetcher(getSignedInDevicesApi, {});
  const saveAccountRequest = useRequest(updateAccountApi);
  const uploadPhotoRequest = useRequest(uploadProfilePhotoApi);
  const photoInput = useRef<HTMLInputElement>(null);

  const formik = useFormik({
    initialValues: {
      fullName: user ? fullNameOf(user) : "",
      email: user?.email ?? "",
    },
    enableReinitialize: true,
    validationSchema: accountProfileSchema,
    async onSubmit(values, formikHelpers) {
      const validProfile = accountProfileSchema.cast(values);
      const [firstName = "", ...otherNames] =
        validProfile.fullName.split(/\s+/);
      const [, error] = await saveAccountRequest.makeRequest({
        firstName,
        lastName: otherNames.join(" "),
        email: validProfile.email,
      });
      if (error) {
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(
            fieldErrorsOf(error, {
              firstName: "fullName",
              lastName: "fullName",
            }),
          );
          return;
        }
        NotifyError(error.message);
        return;
      }
      track("settings_saved", {
        tab: "account",
        changed: changedFieldNames(formik.initialValues, values),
      });
      // The sidebar's user row reads the session, so it updates too.
      await refreshSession();
      NotifySuccess("Changes saved");
    },
  });

  if (!user) {
    return null;
  }

  async function changePhoto(changeEvent: ChangeEvent<HTMLInputElement>) {
    const photoFile = changeEvent.target.files?.[0];
    // Lets the same file be chosen again after an error.
    changeEvent.target.value = "";
    if (!photoFile) {
      return;
    }
    if (!PROFILE_PHOTO_TYPES.includes(photoFile.type)) {
      NotifyError("Choose a JPG or PNG photo.");
      return;
    }
    if (photoFile.size > PROFILE_PHOTO_MAXIMUM_BYTES) {
      NotifyError("Choose a photo of 2 MB or less.");
      return;
    }

    const [uploadedPhoto, uploadError] = await uploadPhotoRequest.makeRequest({
      photoFile,
    });
    if (uploadError) {
      NotifyError(
        uploadError.code === "FILE_TOO_LARGE"
          ? "Choose a photo of 2 MB or less."
          : uploadError.code === "FILE_TYPE_NOT_ALLOWED"
            ? "Choose a JPG or PNG photo."
            : uploadError.message,
      );
      return;
    }
    const [, saveError] = await saveAccountRequest.makeRequest({
      photoFileId: uploadedPhoto.fileId,
    });
    if (saveError) {
      NotifyError(saveError.message);
      return;
    }
    await refreshSession();
    NotifySuccess("Photo changed");
  }

  const fullName = fullNameOf(user);
  const userRoleLabel = membership ? roleLabel(membership.role) : "";
  const isChangingPhoto =
    uploadPhotoRequest.isLoading ||
    (saveAccountRequest.isLoading && !formik.isSubmitting);

  return (
    <>
      <LeaveGuard isDirty={formik.dirty} />

      <SettingsActions>
        <Button
          type="submit"
          form={FORM_ID}
          variant="primary"
          dimension="md"
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty)}
        >
          Save changes
        </Button>
      </SettingsActions>

      <Card isPadded={false}>
        <SettingsSection
          title="Profile"
          description="Shown to your team and in activity logs."
        >
          <div className="flex flex-wrap items-center gap-3.5">
            <Avatar name={fullName} dimension="xl" photoUrl={user.photoUrl} />
            <div className="min-w-0 flex-1">
              <p className="text-md font-semibold text-content">{fullName}</p>
              <p className="text-base text-content-secondary">
                {userRoleLabel}
              </p>
            </div>
            <input
              ref={photoInput}
              type="file"
              accept={PROFILE_PHOTO_TYPES.join(",")}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(changeEvent) => void changePhoto(changeEvent)}
            />
            <Button
              variant="outline"
              dimension="md"
              isLoading={isChangingPhoto}
              onClick={() => photoInput.current?.click()}
            >
              Change photo
            </Button>
          </div>

          <form
            id={FORM_ID}
            onSubmit={formik.handleSubmit}
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
            noValidate
          >
            <Input
              id="fullName"
              type="text"
              label="Full name"
              dimension="md"
              autoComplete="name"
              isRequired
              {...formik.getFieldProps("fullName")}
              error={
                formik.touched.fullName ? formik.errors.fullName : undefined
              }
            />
            <Input
              id="email"
              type="email"
              label="Work email"
              dimension="md"
              autoComplete="email"
              isRequired
              {...formik.getFieldProps("email")}
              error={formik.touched.email ? formik.errors.email : undefined}
            />
            <Input
              id="phone"
              type="tel"
              label="Phone"
              dimension="md"
              prefix={COUNTRY_PREFIX}
              isRequired
              readOnly
              disabled
              value={nationalPhoneOf(user.phone)}
              helperText="To change the number for your sign-in codes, call 0700 GATEPASS."
            />
            <Input
              id="role"
              type="text"
              label="Role"
              dimension="md"
              isRequired
              readOnly
              disabled
              value={userRoleLabel}
              helperText="Only another estate manager can change this"
            />
          </form>
        </SettingsSection>

        <SettingsSection
          title="Password & sign-in"
          description="Two-step sign-in is required for everyone on the console."
        >
          <div className="rounded-md border border-line">
            <div className="flex items-center justify-between gap-4 border-b border-line-soft px-4 py-3">
              <div className="min-w-0">
                <p className="text-base font-semibold text-content">Password</p>
                <p className="text-sm text-content-secondary">
                  {passwordAgeLabel(user.passwordChangedAt)}
                </p>
              </div>
              <Button
                variant="outline"
                dimension="md"
                onClick={() => modal.open(CHANGE_PASSWORD_MODAL)}
              >
                Change password
              </Button>
            </div>
            <div className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p
                  id="two-step-title"
                  className="text-base font-semibold text-content"
                >
                  Two-step sign-in
                </p>
                <p
                  id="two-step-description"
                  className="text-sm text-content-secondary"
                >
                  {user.phoneMasked
                    ? `Codes by SMS to ${user.phoneMasked}`
                    : "Codes by SMS to your phone"}
                </p>
              </div>
              <Switch
                isOn
                isLocked
                onChange={() => undefined}
                labelledBy="two-step-title"
                describedBy="two-step-description"
              />
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          title="Where you’re signed in"
          description="Sign out anywhere you don’t recognise."
        >
          <SessionsCard
            signedInDevices={devicesRequest.response}
            error={devicesRequest.error}
            onRetry={() => void devicesRequest.makeRequest()}
            onChanged={() => void devicesRequest.makeRequest()}
          />
        </SettingsSection>

        <SettingsSection
          title="Sign out"
          description="Gates and guards keep working when you sign out."
        >
          <Button
            variant="outline"
            dimension="md"
            onClick={() => panel.open(SIGN_OUT_PANEL)}
            leftSlot={() => (
              <ArrowRightStartOnRectangleIcon
                className="h-4 w-4"
                aria-hidden="true"
              />
            )}
          >
            Sign out of the console
          </Button>
        </SettingsSection>
      </Card>

      <ChangePasswordModal
        isOpen={modal.value === CHANGE_PASSWORD_MODAL}
        email={user.email ?? ""}
        onClose={modal.close}
        onChanged={() => {
          modal.close();
          void refreshSession();
          void devicesRequest.makeRequest();
        }}
      />
    </>
  );
};

export default SettingsAccount;
