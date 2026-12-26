// 140 · Profile (LandlordEditProfile.dc.html)
import { formatPhone } from "@gatepass/core";
import {
  AppText,
  Button,
  HeaderBar,
  Screen,
  TextField,
  TextLink,
  useToast,
} from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordNavigation } from "../../../navigation/types";
import { useLandlordContext } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useVerifiedIdentityStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { LockedProfileField } from "../components/LockedProfileField";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { ProfilePhotoSheet } from "../components/ProfilePhotoSheet";
import {
  type ProfilePhotoFailure,
  useProfilePhoto,
} from "../hooks/useProfilePhoto";
import { useProfileUpdate } from "../hooks/useProfileUpdate";
import {
  EMAIL_MAXIMUM_LENGTH,
  type ProfileFormValues,
  emailChange,
  emailForUpdate,
  profileFormSchema,
} from "../model/profileForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const PROFILE_AVATAR_EDGE_LENGTH = 64;

const PHOTO_FAILURE_MESSAGES: Record<ProfilePhotoFailure, string> = {
  TOO_LARGE: copy.s140.photoTooLarge,
  WRONG_TYPE: copy.s140.photoWrongType,
  OFFLINE: copy.states.offlineWrite,
  FAILED: copy.s140.photoUploadFailed,
};

/**
 * The account's own profile: the photo and the email can change; the name
 * (from the identity check) and the phone number are locked. "Save
 * changes" opens 141 when the email changed, otherwise goes back to 137
 * with a toast. Back → 137.
 */
export function ProfileScreen() {
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.leaveToAccount);
  const showToast = useToast();
  const user = useSessionStore((session) => session.user);
  const landlordContext = useLandlordContext();
  const identityMethod = useVerifiedIdentityStore(
    (identity) => identity.method,
  );
  const isOffline = useWritesDisabledOffline();
  const profileUpdate = useProfileUpdate();
  const {
    pickedPhoto,
    accessProblem,
    takePhoto,
    chooseFromLibrary,
    retryUpload,
    discardPhoto,
  } = useProfilePhoto();
  const [isPhotoSheetOpen, setIsPhotoSheetOpen] = useState(false);

  const savedEmail = user?.email;
  const { control, handleSubmit, reset, formState } =
    useForm<ProfileFormValues>({
      resolver: zodResolver(profileFormSchema),
      mode: "onChange",
      defaultValues: { email: savedEmail ?? "" },
    });
  const enteredEmail = useWatch({ control, name: "email" });
  const emailChangeKind = emailChange(savedEmail, enteredEmail);
  const hasChanges = emailChangeKind !== "unchanged" || pickedPhoto !== null;
  const { unsavedChangesPrompt, allowLeaving } =
    useUnsavedChangesPrompt(hasChanges);

  const isSaving = profileUpdate.isPending;
  const isPhotoReady = pickedPhoto === null || pickedPhoto.status === "ready";
  // Read on every render: the form only keeps `isValid` up to date once it
  // has been read. Behind `hasChanges &&` it was first read after the
  // change, so an address that arrived in one go (pasted or autofilled)
  // left "Save changes" disabled.
  const isFormValid = formState.isValid;
  const canSave =
    hasChanges && isFormValid && isPhotoReady && !isOffline && !isSaving;

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const displayedPhone = user?.phone
    ? formatPhone(user.phone)
    : (user?.phoneMasked ?? "");
  const nationalNumber = displayedPhone.startsWith(copy.common.phonePrefix)
    ? displayedPhone.slice(copy.common.phonePrefix.length).trim()
    : displayedPhone;
  const nameNote =
    landlordContext?.role === "CARETAKER"
      ? copy.s140.nameLockedCaretaker
      : identityMethod === "NIN"
        ? copy.s140.nameFromNin
        : copy.s140.nameFromBvn;

  const save = handleSubmit((formValues) => {
    profileUpdate.mutate(
      {
        ...(emailChangeKind !== "unchanged"
          ? { email: emailForUpdate(formValues.email) }
          : {}),
        ...(pickedPhoto?.fileId ? { photoFileId: pickedPhoto.fileId } : {}),
      },
      {
        onSuccess() {
          allowLeaving();
          if (emailChangeKind === "unchanged") {
            showToast(copy.s140.profileUpdated);
            goBack();
            return;
          }
          navigation.replace(
            "ProfileSaved",
            emailChangeKind === "removed" ? { emailRemoved: true } : undefined,
          );
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "PROFILE_FIELD_LOCKED") {
            // The platform refused the change: show what is saved again.
            showToast(copy.s140.fieldLocked);
            reset({ email: savedEmail ?? "" });
            discardPhoto();
            return;
          }
          if (error.fieldIssue("photoFileId") !== undefined) {
            showToast(copy.s140.photoNotUsable);
            discardPhoto();
            return;
          }
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : error.fieldIssue("email") !== undefined
                ? copy.s140.emailInvalid
                : generalErrorMessage(error),
          );
        },
      },
    );
  }, announceFirstInvalidField);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s140.saveChanges}
            disabled={!canSave}
            isLoading={isSaving}
            onPress={() => void save()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s140.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>
        <View style={styles.photo}>
          <View accessible accessibilityLabel={copy.s140.profilePhoto}>
            <ProfileAvatar
              fullName={fullName}
              photoUri={pickedPhoto?.localUri ?? user?.photoUrl}
              edgeLength={PROFILE_AVATAR_EDGE_LENGTH}
            />
          </View>
          <View style={styles.photoText}>
            <TextLink
              label={copy.s140.changePhoto}
              variant="body"
              align="left"
              disabled={isSaving}
              onPress={() => setIsPhotoSheetOpen(true)}
            />
            <AppText variant="meta" tone="secondary">
              {copy.s140.photoNote}
            </AppText>
            {pickedPhoto?.status === "uploading" ? (
              <View accessibilityLiveRegion="polite" style={styles.photoStatus}>
                <ActivityIndicator size="small" />
                <AppText variant="meta" tone="secondary">
                  {copy.s140.photoUploading}
                </AppText>
              </View>
            ) : null}
            {pickedPhoto?.status === "failed" && pickedPhoto.failure ? (
              <View accessibilityLiveRegion="polite" style={styles.photoStatus}>
                <AppText variant="meta" tone="deny" style={styles.photoFailure}>
                  {PHOTO_FAILURE_MESSAGES[pickedPhoto.failure]}
                </AppText>
                {pickedPhoto.failure === "OFFLINE" ||
                pickedPhoto.failure === "FAILED" ? (
                  <TextLink
                    label={copy.uploads.retry}
                    accessibilityLabel={copy.s140.retryPhotoUpload}
                    variant="meta"
                    onPress={retryUpload}
                  />
                ) : null}
              </View>
            ) : null}
            {accessProblem ? (
              <AppText
                variant="meta"
                tone="deny"
                accessibilityLiveRegion="polite"
              >
                {accessProblem === "camera"
                  ? copy.s140.cameraAccessNeeded
                  : copy.s140.libraryAccessNeeded}
              </AppText>
            ) : null}
          </View>
        </View>

        <View style={styles.name}>
          <View style={styles.nameFields}>
            <View style={styles.nameField}>
              <LockedProfileField
                label={copy.s140.firstName}
                value={user?.firstName ?? ""}
              />
            </View>
            <View style={styles.nameField}>
              <LockedProfileField
                label={copy.s140.lastName}
                value={user?.lastName ?? ""}
              />
            </View>
          </View>
          <AppText variant="meta" tone="secondary">
            {nameNote}
          </AppText>
        </View>

        <LockedProfileField
          label={copy.s140.phoneNumber}
          prefix={copy.common.phonePrefix}
          value={nationalNumber}
          helperText={copy.s140.phoneHelper}
        />

        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s140.email}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              maxLength={EMAIL_MAXIMUM_LENGTH}
              returnKeyType="done"
              helperText={copy.s140.emailHelper}
              error={
                fieldState.error && fieldState.isTouched
                  ? copy.s140.emailInvalid
                  : undefined
              }
            />
          )}
        />
      </View>

      <ProfilePhotoSheet
        isOpen={isPhotoSheetOpen}
        onClose={() => setIsPhotoSheetOpen(false)}
        onTakePhoto={() => void takePhoto()}
        onChooseFromLibrary={() => void chooseFromLibrary()}
        onRemovePhoto={pickedPhoto ? discardPhoto : undefined}
      />
      {unsavedChangesPrompt}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: 8 },
  content: { gap: 16 },
  photo: { flexDirection: "row", alignItems: "center", gap: 16 },
  photoText: { flex: 1, gap: 2 },
  photoStatus: { flexDirection: "row", alignItems: "center", gap: 8 },
  photoFailure: { flex: 1 },
  name: { gap: 8 },
  nameFields: { flexDirection: "row", gap: 12 },
  nameField: { flex: 1 },
});
