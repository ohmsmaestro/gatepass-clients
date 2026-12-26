// 104 · Your details (LandlordSignup.dc.html)
import { AppError } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  HeaderBar,
  Icon,
  PickerField,
  Screen,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import {
  usePendingInviteStore,
  useRegistrationDraftStore,
} from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { InviteSummaryCard } from "../components/InviteSummaryCard";
import { OptionListSheet } from "../../../shared/components/OptionListSheet";
import { RegistrationProgress } from "../components/RegistrationProgress";
import { useStartSignup } from "../hooks/useSignup";
import {
  type DetailsFormValues,
  OWNERSHIP_OPTIONS,
  detailsFormSchema,
  ownershipLabel,
} from "../model/detailsForm";
import { analytics } from "../../../shared/analytics/analytics";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

/** The invite ended while the person was filling the form. */
const INVITE_GONE_CODES: ReadonlySet<string> = new Set([
  "INVITE_EXPIRED",
  "INVITE_NOT_FOUND",
  "INVALID_STATE_TRANSITION",
]);

/**
 * Step 1 of 4. Names as on the BVN, the invite's phone number (masked and
 * read-only, D-47), an optional email and how the units are owned.
 * "Continue" asks the platform to text the code to the invite's number.
 */
export function SignupDetailsScreen() {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const inviteCode = useRegistrationDraftStore((draft) => draft.inviteCode);
  const invite = useRegistrationDraftStore((draft) => draft.invite);
  const savedDetails = useRegistrationDraftStore((draft) => draft.details);
  const startSignup = useStartSignup();
  const [startError, setStartError] = useState<AppError | null>(null);
  const [isOwnershipSheetOpen, setIsOwnershipSheetOpen] = useState(false);

  const isCaretakerInvite = invite?.type === "CARETAKER";
  const formSchema = useMemo(
    () => detailsFormSchema({ needsOwnership: !isCaretakerInvite }),
    [isCaretakerInvite],
  );
  const { control, handleSubmit, formState } = useForm<DetailsFormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: savedDetails ?? {
      // The estate's spelling is a starting point; the BVN spelling wins.
      firstName: invite?.inviteeFirstName ?? "",
      lastName: "",
      middleName: "",
      email: "",
      ownershipType: isCaretakerInvite ? null : "OWNER",
    },
  });

  const submit = handleSubmit((formValues) => {
    if (inviteCode === null) {
      setStartError(
        new AppError({
          code: "INVITE_NOT_FOUND",
          message: copy.s104.inviteGone,
        }),
      );
      return;
    }
    setStartError(null);
    startSignup.mutate(inviteCode, {
      onSuccess(challenge) {
        useRegistrationDraftStore.getState().saveDetails(
          {
            firstName: formValues.firstName.trim(),
            lastName: formValues.lastName.trim(),
            middleName: formValues.middleName.trim(),
            email: formValues.email.trim(),
            ownershipType: formValues.ownershipType,
          },
          challenge,
        );
        analytics.track("lnd_signup_details_completed", {
          ownership_type: formValues.ownershipType ?? "NONE",
          has_email: formValues.email.trim().length > 0,
        });
        navigation.navigate("SignupVerifyPhone");
      },
      onError: (thrownValue) => setStartError(toAppError(thrownValue)),
    });
  }, announceFirstInvalidField);

  function signInToAcceptInvite() {
    if (inviteCode !== null) {
      usePendingInviteStore.getState().hold(inviteCode, "acceptAfterSignIn");
    }
    setStartError(null);
    navigation.popTo("AuthStack", { screen: "SignIn" });
  }

  const isPhoneInUse = startError?.code === "PHONE_IN_USE";
  let errorMessage: string | undefined;
  if (startError !== null && !isPhoneInUse) {
    if (startError.code === "INVITE_PHONE_MISMATCH") {
      errorMessage = copy.s104.phoneMismatch(
        invite?.inviterName ?? invite?.estateName ?? "",
      );
    } else if (INVITE_GONE_CODES.has(startError.code)) {
      errorMessage = copy.s104.inviteGone;
    } else {
      errorMessage = generalErrorMessage(startError);
    }
  }

  const isSubmitting = startSignup.isPending;
  const isOffline = useWritesDisabledOffline();

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s104.continueLabel}
            disabled={!formState.isValid || isOffline}
            isLoading={isSubmitting}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s104.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.s104.intro}</AppText>
        <RegistrationProgress
          step={1}
          totalSteps={isCaretakerInvite ? 3 : 4}
          label={
            isCaretakerInvite
              ? copy.s104.caretakerStepLabel
              : copy.s104.stepLabel
          }
        />
        {invite ? (
          <InviteSummaryCard
            title={copy.s104.invitedBy(invite.inviterName)}
            detail={
              isCaretakerInvite
                ? copy.s104.caretakerRole(invite.unitsLabel)
                : copy.s104.roleAndUnits(invite.unitsLabel)
            }
          />
        ) : null}
        <View style={styles.nameRow}>
          <View style={styles.nameColumn}>
            <Controller
              control={control}
              name="firstName"
              render={({ field, fieldState }) => (
                <TextField
                  label={copy.s104.firstNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSubmitting}
                  autoCapitalize="words"
                  autoComplete="given-name"
                  textContentType="givenName"
                  error={
                    fieldState.isTouched ? fieldState.error?.message : undefined
                  }
                />
              )}
            />
          </View>
          <View style={styles.nameColumn}>
            <Controller
              control={control}
              name="lastName"
              render={({ field, fieldState }) => (
                <TextField
                  label={copy.s104.lastNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSubmitting}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  textContentType="familyName"
                  error={
                    fieldState.isTouched ? fieldState.error?.message : undefined
                  }
                />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="middleName"
          render={({ field }) => (
            <TextField
              label={copy.s104.middleNameLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSubmitting}
              autoCapitalize="words"
              autoComplete="additional-name"
              textContentType="middleName"
              helperText={
                isCaretakerInvite
                  ? copy.s104.caretakerMiddleNameHint
                  : copy.s104.middleNameHint
              }
            />
          )}
        />
        {/* From the invite: shown masked, never editable, never sent. */}
        <TextField
          label={copy.common.phoneNumberLabel}
          value={invite?.phoneMasked ?? ""}
          editable={false}
          accessibilityHint={copy.common.lockedField}
          helperText={copy.s104.phoneHint}
          style={{ color: theme.colors.textSecondary }}
          trailingSlot={
            <Icon
              name="lock"
              size={theme.sizes.icon - 6}
              color={theme.colors.textPlaceholder}
            />
          }
        />
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s104.emailLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSubmitting}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              helperText={copy.s104.emailHint}
              error={
                fieldState.isTouched ? fieldState.error?.message : undefined
              }
            />
          )}
        />
        {isCaretakerInvite ? null : (
          <Controller
            control={control}
            name="ownershipType"
            render={({ field, fieldState }) => (
              <>
                <PickerField
                  label={copy.s104.ownershipLabel}
                  isRequired
                  value={ownershipLabel(field.value)}
                  placeholder={copy.s104.ownershipPlaceholder}
                  detail={copy.s104.ownershipDetail}
                  isDisabled={isSubmitting}
                  onPress={() => setIsOwnershipSheetOpen(true)}
                  error={fieldState.error?.message}
                />
                <OptionListSheet
                  isOpen={isOwnershipSheetOpen}
                  onClose={() => setIsOwnershipSheetOpen(false)}
                  title={copy.s104.ownershipLabel}
                  options={OWNERSHIP_OPTIONS}
                  selectedValue={field.value}
                  onSelect={field.onChange}
                />
              </>
            )}
          />
        )}
        <Banner tone="allow" icon="shieldCheck" message={copy.s104.banner} />
        {errorMessage ? (
          <Banner tone="deny" announce="alert" message={errorMessage} />
        ) : null}
      </View>
      <BottomSheet
        isOpen={isPhoneInUse}
        onClose={() => setStartError(null)}
        title={copy.s104.phoneInUseTitle}
      >
        <View style={styles.dialog}>
          <AppText tone="secondary">{copy.s104.phoneInUse}</AppText>
          <Button label={copy.common.signIn} onPress={signInToAcceptInvite} />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  nameRow: { flexDirection: "row", gap: 12 },
  nameColumn: { flex: 1 },
  dialog: { gap: 16, paddingBottom: 8 },
  footer: { gap: 8 },
});
