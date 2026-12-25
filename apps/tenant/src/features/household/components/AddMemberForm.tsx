import { formatNationalPhoneInput } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  ChipGroup,
  PhoneField,
  TextField,
  ToggleRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { HouseholdInviteAnswer } from "../api/householdApi";
import { useInviteHouseholdMember } from "../hooks/useHouseholdMutations";
import {
  type MemberFormValues,
  type Relationship,
  INITIAL_MEMBER_FORM_VALUES,
  MEMBER_NAME_MAXIMUM_LENGTH,
  RELATIONSHIPS,
  inviteRequestFromForm,
  memberFormErrors,
} from "../model/memberForm";

interface AddMemberFormProps {
  onCancel: () => void;
  /** The invite was sent: the platform's answer and what was granted. */
  onInvited: (
    inviteAnswer: HouseholdInviteAnswer,
    grants: { canCreatePasses: boolean; getsGateRequests: boolean },
  ) => void;
}

const RELATIONSHIP_OPTIONS = RELATIONSHIPS.map((relationship) => ({
  value: relationship,
  label: copy.household.form.relationship[relationship],
}));

/**
 * The green-bordered "Add a member" card of 58: name, phone, relationship
 * and the two switches. "Send invite" posts with the `Idempotency-Key` of
 * this form, so a retry cannot invite twice.
 */
export function AddMemberForm({ onCancel, onInvited }: AddMemberFormProps) {
  const theme = useTheme();
  const isOnline = useIsOnline();
  const inviteMember = useInviteHouseholdMember();
  const { keyFor, renewKey } = useSubmissionKey();
  const [values, setValues] = useState<MemberFormValues>(
    INITIAL_MEMBER_FORM_VALUES,
  );
  const [hasTriedToSubmit, setTriedToSubmit] = useState(false);
  const [phoneError, setPhoneError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);

  const errors = hasTriedToSubmit ? memberFormErrors(values) : {};

  function change(changes: Partial<MemberFormValues>) {
    setValues((currentValues) => ({ ...currentValues, ...changes }));
    setFormError(null);
  }

  function submit() {
    setTriedToSubmit(true);
    setPhoneError(undefined);
    setFormError(null);
    const request = inviteRequestFromForm(values);
    if (request === null) {
      return;
    }
    inviteMember.mutate(
      { request, idempotencyKey: keyFor(request) },
      {
        onSuccess(inviteAnswer) {
          renewKey();
          onInvited(inviteAnswer, {
            canCreatePasses: values.canCreatePasses,
            getsGateRequests: values.getsGateRequests,
          });
        },
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.code === "PHONE_ALREADY_MEMBER") {
            setPhoneError(copy.household.form.alreadyMember);
          } else if (appError.code === "HOUSEHOLD_LIMIT") {
            setFormError(copy.household.form.limitReached);
          } else if (appError.code === "IDEMPOTENCY_KEY_REUSED") {
            renewKey();
            setFormError(copy.common.somethingWentWrong);
          } else {
            const nameMessage = appError.fieldMessage("name");
            const phoneMessage = appError.fieldMessage("phone");
            if (phoneMessage) {
              setPhoneError(phoneMessage);
            }
            if (!phoneMessage) {
              setFormError(nameMessage ?? generalErrorMessage(appError));
            }
          }
        },
      },
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.accent,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <AppText variant="section">{copy.household.form.heading}</AppText>
      <TextField
        label={copy.household.form.nameLabel}
        placeholder={copy.household.form.namePlaceholder}
        value={values.name}
        onChangeText={(name) => change({ name })}
        maxLength={MEMBER_NAME_MAXIMUM_LENGTH}
        autoCapitalize="words"
        autoComplete="name"
        error={errors.name}
        editable={!inviteMember.isPending}
      />
      <PhoneField
        label={copy.household.form.phoneLabel}
        value={values.phone}
        onChangeValue={(phone) => {
          setPhoneError(undefined);
          change({ phone: formatNationalPhoneInput(phone) });
        }}
        error={phoneError ?? errors.phone}
        editable={!inviteMember.isPending}
      />
      <View style={styles.relationship}>
        <AppText variant="label">
          {copy.household.form.relationshipLabel}
        </AppText>
        <ChipGroup<Relationship | "">
          accessibilityLabel={copy.household.form.relationshipLabel}
          options={RELATIONSHIP_OPTIONS}
          value={values.relationship ?? ""}
          onChangeValue={(relationship) =>
            change({ relationship: relationship === "" ? null : relationship })
          }
          isDisabled={inviteMember.isPending}
        />
        {errors.relationship ? (
          <AppText variant="meta" tone="deny" accessibilityRole="alert">
            {errors.relationship}
          </AppText>
        ) : null}
      </View>
      <ToggleRow
        title={copy.household.form.canCreatePasses}
        isOn={values.canCreatePasses}
        onChangeOn={(canCreatePasses) => change({ canCreatePasses })}
        isDisabled={inviteMember.isPending}
      />
      <ToggleRow
        title={copy.household.form.getsGateRequests}
        isOn={values.getsGateRequests}
        onChangeOn={(getsGateRequests) => change({ getsGateRequests })}
        isDisabled={inviteMember.isPending}
      />
      {formError ? (
        <Banner tone="deny" announce="alert" message={formError} />
      ) : null}
      {!isOnline ? (
        <AppText variant="meta" tone="secondary">
          {copy.household.list.needsInternet}
        </AppText>
      ) : null}
      <Button
        label={copy.household.form.sendInvite}
        isLoading={inviteMember.isPending}
        disabled={!isOnline}
        onPress={submit}
      />
      <Button
        label={copy.household.form.cancel}
        variant="link"
        disabled={inviteMember.isPending}
        onPress={onCancel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, padding: 16, gap: 14 },
  relationship: { gap: 8 },
});
