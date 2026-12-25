// 50 · Personal details (EditProfile.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  HeaderBar,
  ListCard,
  ListRow,
  Screen,
  TextField,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { PhotoSource } from "../../../lib/upload";
import {
  type ProfilePhotoProblem,
  useProfilePhoto,
} from "../hooks/useProfilePhoto";
import { useUpdateProfile } from "../hooks/useUpdateProfile";
import {
  type EditProfileFormValues,
  GUARD_DISPLAY_NAME_MAXIMUM_LENGTH,
  NAME_MAXIMUM_LENGTH,
  editProfileDefaults,
  editProfileFormSchema,
  hasProfileChanges,
  profileChangesFrom,
} from "../model/editProfileForm";

const PHOTO_DIAMETER = 96;

const FORM_FIELDS = [
  "firstName",
  "lastName",
  "email",
  "guardDisplayName",
] as const;

function photoProblemMessage(problem: ProfilePhotoProblem): string {
  const editCopy = copy.profile.editProfile;
  switch (problem) {
    case "permissionDenied":
      return editCopy.photoPermissionDenied;
    case "tooLarge":
      return editCopy.photoTooLarge;
    case "wrongType":
      return editCopy.photoWrongType;
    case "offline":
      return copy.common.offline;
    case "uploadFailed":
      return editCopy.photoUploadFailed;
  }
}

/**
 * Name, photo, optional email and the name guards see. "Save changes"
 * stays off until something differs from the saved profile; the platform's
 * answer goes into the session, then the result screen (51) replaces this
 * one.
 */
export function EditProfile() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const user = useSessionStore((session) => session.user);
  const updateProfile = useUpdateProfile();
  const { photo, choosePhoto, discardPhoto } = useProfilePhoto();
  const [isPhotoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const editCopy = copy.profile.editProfile;
  const { control, handleSubmit, setError, resetField } =
    useForm<EditProfileFormValues>({
      resolver: zodResolver(editProfileFormSchema),
      mode: "onChange",
      defaultValues: editProfileDefaults(user),
    });
  const watchedValues = useWatch({ control });
  const pendingChanges = profileChangesFrom(
    {
      firstName: (watchedValues.firstName ?? "").trim(),
      lastName: (watchedValues.lastName ?? "").trim(),
      email: (watchedValues.email ?? "").trim(),
      guardDisplayName: (watchedValues.guardDisplayName ?? "").trim(),
    },
    user,
    photo.fileId,
  );
  const canSave =
    hasProfileChanges(pendingChanges) &&
    !photo.isUploading &&
    !updateProfile.isPending &&
    isOnline;

  function openPhotoSource(source: PhotoSource) {
    setPhotoSheetOpen(false);
    void choosePhoto(source);
  }

  const save = handleSubmit((formValues) => {
    setFormError(null);
    const changes = profileChangesFrom(formValues, user, photo.fileId);
    if (!hasProfileChanges(changes)) {
      return;
    }
    updateProfile.mutate(changes, {
      onSuccess() {
        navigation.replace("ProfileSaved");
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        if (appError.code === "VALIDATION_FAILED") {
          let hasFieldMessage = false;
          for (const fieldName of FORM_FIELDS) {
            const fieldMessage = appError.fieldMessage(fieldName);
            if (fieldMessage !== undefined) {
              setError(fieldName, { message: fieldMessage });
              hasFieldMessage = true;
            }
          }
          if (appError.fieldIssue("photoFileId") !== undefined) {
            discardPhoto("uploadFailed");
            hasFieldMessage = true;
          }
          if (!hasFieldMessage) {
            setFormError(generalErrorMessage(appError));
          }
          return;
        }
        if (appError.code === "PROFILE_FIELD_LOCKED") {
          // The locked fields go back to what is saved, with the platform's words.
          const lockedField = appError.textDetail("field");
          const lockedFields = FORM_FIELDS.filter(
            (fieldName) =>
              fieldName in changes &&
              (lockedField === undefined || lockedField === fieldName),
          );
          for (const fieldName of lockedFields) {
            resetField(fieldName);
          }
          setFormError(appError.message || generalErrorMessage(appError));
          return;
        }
        setFormError(
          appError.code === "CONFLICT_STALE_VERSION"
            ? editCopy.changedElsewhere
            : generalErrorMessage(appError),
        );
      },
    });
  });

  const photoUri = photo.localUri ?? user?.photoUrl;

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {!isOnline ? (
            <AppText variant="meta" tone="secondary" align="center">
              {copy.common.needsInternet}
            </AppText>
          ) : null}
          <Button
            label={editCopy.saveChanges}
            isLoading={updateProfile.isPending}
            disabled={!canSave}
            onPress={() => void save()}
          />
        </View>
      }
      contentStyle={styles.content}
    >
      <HeaderBar title={editCopy.title} onBackPress={() => navigation.goBack()} />

      <View style={styles.photoBlock}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={editCopy.photoLabel}
          style={[
            styles.photo,
            {
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
              borderStyle: photoUri ? "solid" : "dashed",
            },
          ]}
        >
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.photoImage} />
          ) : (
            <AppText variant="meta" tone="secondary" align="center">
              {editCopy.photoLabel}
            </AppText>
          )}
          {photo.isUploading ? (
            <View
              style={[
                styles.photoBusy,
                { backgroundColor: theme.colors.surface },
              ]}
            >
              <ActivityIndicator
                color={theme.colors.accent}
                accessibilityLabel={editCopy.photoUploading}
              />
            </View>
          ) : null}
        </View>
        <TextLink
          label={editCopy.changePhoto}
          align="center"
          disabled={photo.isUploading || updateProfile.isPending}
          onPress={() => setPhotoSheetOpen(true)}
        />
        {photo.problem !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={photoProblemMessage(photo.problem)}
          />
        ) : photo.fileId !== null ? (
          <AppText variant="meta" tone="secondary" align="center">
            {editCopy.photoReady}
          </AppText>
        ) : null}
      </View>

      <View style={styles.nameRow}>
        <View style={styles.nameField}>
          <Controller
            control={control}
            name="firstName"
            render={({ field, fieldState }) => (
              <TextField
                label={editCopy.firstName}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                maxLength={NAME_MAXIMUM_LENGTH}
                autoCapitalize="words"
                autoComplete="given-name"
                textContentType="givenName"
              />
            )}
          />
        </View>
        <View style={styles.nameField}>
          <Controller
            control={control}
            name="lastName"
            render={({ field, fieldState }) => (
              <TextField
                label={editCopy.lastName}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                maxLength={NAME_MAXIMUM_LENGTH}
                autoCapitalize="words"
                autoComplete="family-name"
                textContentType="familyName"
              />
            )}
          />
        </View>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label={editCopy.email}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />
        )}
      />

      <Controller
        control={control}
        name="guardDisplayName"
        render={({ field, fieldState }) => (
          <TextField
            label={editCopy.guardDisplayName}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            helperText={editCopy.guardDisplayNameHelper}
            maxLength={GUARD_DISPLAY_NAME_MAXIMUM_LENGTH}
            autoCapitalize="words"
          />
        )}
      />

      {formError !== null ? (
        <Banner tone="deny" announce="alert" message={formError} />
      ) : null}

      <BottomSheet
        isOpen={isPhotoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        title={editCopy.photoSheetTitle}
      >
        <View style={styles.sheet}>
          <ListCard accessibilityLabel={editCopy.photoSheetTitle}>
            <ListRow
              title={editCopy.takePhoto}
              onPress={() => openPhotoSource("camera")}
            />
            <ListRow
              title={editCopy.chooseFromLibrary}
              onPress={() => openPhotoSource("library")}
            />
          </ListCard>
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 16 },
  footer: { gap: 8 },
  photoBlock: { alignItems: "center", gap: 10 },
  photo: {
    width: PHOTO_DIAMETER,
    height: PHOTO_DIAMETER,
    borderRadius: PHOTO_DIAMETER / 2,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    padding: 8,
  },
  photoImage: {
    position: "absolute",
    top: 0,
    left: 0,
    width: PHOTO_DIAMETER,
    height: PHOTO_DIAMETER,
  },
  photoBusy: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    opacity: 0.8,
  },
  nameRow: { flexDirection: "row", gap: 12 },
  nameField: { flex: 1 },
  sheet: { paddingBottom: 8 },
});
