/** 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  EstateProfile,
  EstateRulesDocument,
  Gate,
  SettlementAccountResponse,
} from "@/api/interfaces/settings";
import {
  getEstateProfileApi,
  getGatesApi,
  getSettlementAccountApi,
  updateEstateProfileApi,
} from "@/api/settings";
import LeaveGuard from "@/components/guards/leave-guard";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import EstateAccountCard from "@/components/settings/estate-account-card";
import EstateAccountModal from "@/components/settings/estate-account-modal";
import EstateRulesCard from "@/components/settings/estate-rules-card";
import EstateRulesModal from "@/components/settings/estate-rules-modal";
import GateEditorModal from "@/components/settings/gate-editor-modal";
import GatesTable from "@/components/settings/gates-table";
import RemoveEstateRulesDialog from "@/components/settings/remove-estate-rules-dialog";
import SettingsActions from "@/components/settings/settings-actions";
import SettingsSection from "@/components/settings/settings-section";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import Input from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import AuthContext from "@/context/auth-context";
import EstateContext from "@/context/estate-context";
import { estateProfileSchema } from "@/schema/estate";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  STALE_VERSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import { changedFieldNames } from "@/utils/functions/analytics-buckets";
import { track } from "@/utils/functions/track";

const FORM_ID = "estate-profile-form";
const GATE_MODAL = "gate";
const ACCOUNT_MODAL = "account";
const RULES_MODAL = "rules";
const REMOVE_RULES_MODAL = "remove-rules";
const NEW_GATE_ID = "new";

function profileValuesOf(estateProfile: EstateProfile | undefined) {
  return {
    name: estateProfile?.name ?? "",
    associationName: estateProfile?.associationName ?? "",
    address: estateProfile?.address ?? "",
    rcNumber: estateProfile?.rcNumber ?? "",
  };
}

const ProfileFieldsSkeleton = () => (
  <div role="status" className="grid grid-cols-1 gap-4 md:grid-cols-2">
    <span className="sr-only">Loading the estate profile</span>
    {[1, 2, 3, 4].map((fieldNumber) => (
      <div key={fieldNumber} className="space-y-2">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-field w-full" />
      </div>
    ))}
  </div>
);

/**
 * Estate managers edit the profile, the estate rules document, the estate
 * account and the gates. Every other role reads the profile, the rules
 * and the gates; the estate account is not shown to them at all (the
 * platform only answers estate managers).
 */
const SettingsEstate = () => {
  const { can } = AuthContext.useContainer();
  const estateReference = EstateContext.useContainer();
  const modal = useOverlay("modal");
  const [searchParameters] = useSearchParams();
  const canEdit = can("SETTINGS");

  const profileRequest = useFetcher(getEstateProfileApi, {});
  const gatesRequest = useFetcher(getGatesApi, {});
  const settlementAccountRequest = useFetcher(
    getSettlementAccountApi,
    { canEdit },
    ["canEdit"],
  );
  const saveProfileRequest = useRequest(updateEstateProfileApi);

  /** The profile as last saved here; newer than what the page loaded. */
  const [savedProfile, setSavedProfile] = useState<EstateProfile>();
  const [savedSettlementAccount, setSavedSettlementAccount] =
    useState<SettlementAccountResponse>();
  const estateProfile = savedProfile ?? profileRequest.response;
  const settlementAccount =
    savedSettlementAccount ?? settlementAccountRequest.response;

  const formik = useFormik({
    initialValues: profileValuesOf(estateProfile),
    enableReinitialize: true,
    validationSchema: estateProfileSchema,
    async onSubmit(values, formikHelpers) {
      if (!estateProfile) {
        return;
      }
      const validProfile = estateProfileSchema.cast(values);
      const rcNumber = validProfile.rcNumber?.toUpperCase();
      const [updatedProfile, error] = await saveProfileRequest.makeRequest({
        version: estateProfile.version,
        name: validProfile.name,
        associationName: validProfile.associationName,
        address: validProfile.address,
        rcNumber: rcNumber ? rcNumber : null,
      });

      if (error) {
        if (isStaleVersionError(error)) {
          // Load the other person's values into the form, then say so.
          setSavedProfile(undefined);
          await profileRequest.makeRequest();
          NotifyWarning(STALE_VERSION_MESSAGE);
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

      track("settings_saved", {
        tab: "estate",
        changed: changedFieldNames(formik.initialValues, values),
      });
      setSavedProfile(updatedProfile);
      estateReference.profile.set(updatedProfile);
      NotifySuccess("Changes saved");
    },
  });

  const editedGateId =
    modal.value === GATE_MODAL ? searchParameters.get("gateId") : null;
  const editedGate: Gate | null =
    gatesRequest.response?.find((gate) => gate.id === editedGateId) ?? null;
  const isGateEditorOpen =
    canEdit &&
    modal.value === GATE_MODAL &&
    (editedGateId === NEW_GATE_ID || editedGate !== null);

  const rulesDocument = estateProfile?.rulesDocument ?? null;

  /** The rules were published, replaced or removed: the profile carries them. */
  function showRulesDocument(newRulesDocument: EstateRulesDocument | null) {
    if (!estateProfile) {
      return;
    }
    const updatedProfile = {
      ...estateProfile,
      rulesDocument: newRulesDocument ?? undefined,
    };
    setSavedProfile(updatedProfile);
    estateReference.profile.set(updatedProfile);
    track("settings_saved", { tab: "estate", changed: ["rulesDocument"] });
    modal.close();
  }

  function refreshGates() {
    void gatesRequest.makeRequest();
    void estateReference.gates.refresh();
  }

  function errorOf(fieldName: keyof typeof formik.values) {
    return formik.touched[fieldName] ? formik.errors[fieldName] : undefined;
  }

  return (
    <>
      <LeaveGuard isDirty={formik.dirty} />

      {canEdit ? (
        <SettingsActions>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={saveProfileRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty)}
          >
            Save changes
          </Button>
        </SettingsActions>
      ) : null}

      {!canEdit ? (
        <Callout variant="info">
          Only an estate manager can change these settings.
        </Callout>
      ) : null}

      <Card isPadded={false}>
        <SettingsSection
          title="Estate profile"
          description="Shown to landlords, tenants and guards in the app."
        >
          {estateProfile ? (
            <form
              id={FORM_ID}
              onSubmit={formik.handleSubmit}
              className="grid grid-cols-1 gap-4 md:grid-cols-2"
              noValidate
            >
              <Input
                id="name"
                type="text"
                label="Estate name"
                dimension="md"
                isRequired
                disabled={!canEdit}
                {...formik.getFieldProps("name")}
                error={errorOf("name")}
              />
              <Input
                id="associationName"
                type="text"
                label="Residents’ association"
                dimension="md"
                isRequired
                disabled={!canEdit}
                {...formik.getFieldProps("associationName")}
                error={errorOf("associationName")}
              />
              <Input
                id="address"
                type="text"
                label="Address"
                dimension="md"
                isRequired
                disabled={!canEdit}
                {...formik.getFieldProps("address")}
                error={errorOf("address")}
              />
              <Input
                id="rcNumber"
                type="text"
                label="CAC / RC number"
                dimension="md"
                isOptional
                disabled={!canEdit}
                {...formik.getFieldProps("rcNumber")}
                error={errorOf("rcNumber")}
              />
            </form>
          ) : profileRequest.error ? (
            <ErrorState
              message="We couldn’t load the estate profile."
              onRetry={() => void profileRequest.makeRequest()}
            />
          ) : (
            <ProfileFieldsSkeleton />
          )}
        </SettingsSection>

        {estateProfile ? (
          <SettingsSection
            // Proposed copy
            title="Estate rules"
            // Proposed copy
            description="The house rules landlords share with their tenants."
          >
            <EstateRulesCard
              rulesDocument={rulesDocument}
              canEdit={canEdit}
              onUpload={() => modal.open(RULES_MODAL)}
              onRemove={() => modal.open(REMOVE_RULES_MODAL)}
            />
          </SettingsSection>
        ) : null}

        {canEdit ? (
          <SettingsSection
            title="Estate account"
            description="Service charge and levies settle here the next business day."
          >
            <EstateAccountCard
              settlementAccount={settlementAccount}
              error={settlementAccountRequest.error}
              onRetry={() => void settlementAccountRequest.makeRequest()}
              onChangeAccount={() => modal.open(ACCOUNT_MODAL)}
            />
          </SettingsSection>
        ) : null}

        <SettingsSection
          title="Gates"
          description="Each gate has opening hours and one enrolled phone."
        >
          <GatesTable
            gates={gatesRequest.response}
            error={gatesRequest.error}
            onRetry={() => void gatesRequest.makeRequest()}
            canEdit={canEdit}
            canOpenGuards={can("GUARDS")}
            onAddGate={() => modal.open(GATE_MODAL, { gateId: NEW_GATE_ID })}
            onEditGate={(gate) => modal.open(GATE_MODAL, { gateId: gate.id })}
          />
        </SettingsSection>
      </Card>

      <GateEditorModal
        isOpen={isGateEditorOpen}
        gate={editedGate}
        onClose={modal.close}
        onSaved={() => {
          refreshGates();
          modal.close();
        }}
        onStale={refreshGates}
      />

      <EstateRulesModal
        isOpen={canEdit && modal.value === RULES_MODAL}
        currentDocument={rulesDocument}
        onClose={modal.close}
        onSaved={showRulesDocument}
      />

      <RemoveEstateRulesDialog
        isOpen={
          canEdit && modal.value === REMOVE_RULES_MODAL && rulesDocument !== null
        }
        onClose={modal.close}
        onRemoved={() => showRulesDocument(null)}
      />

      <EstateAccountModal
        isOpen={canEdit && modal.value === ACCOUNT_MODAL}
        associationName={estateProfile?.associationName ?? "the association"}
        isReplacing={Boolean(settlementAccount?.account)}
        onClose={modal.close}
        onSaved={(updatedSettlementAccount) => {
          setSavedSettlementAccount(updatedSettlementAccount);
          modal.close();
        }}
      />
    </>
  );
};

export default SettingsEstate;
