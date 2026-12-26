// 113 · Add property (AddProperty.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  Button,
  Card,
  ChipGroup,
  EmptyState,
  HeaderBar,
  PickerField,
  Screen,
  SectionHeading,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  Stepper,
  TextField,
  ToggleRow,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { useLandlordDestinations } from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { useLandlordContext } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { FileUploadZone } from "../../../shared/uploads/FileUploadZone";
import {
  UploadedFileRow,
  uploadFailureMessage,
} from "../../../shared/uploads/UploadedFileRow";
import {
  type AcceptedFileKind,
  type FileUploads,
  useFileUploads,
} from "../../../shared/uploads/useFileUploads";
import { LockedField } from "../components/LockedField";
import { OptionPickerSheet } from "../components/OptionPickerSheet";
import { PhotoUploadList } from "../components/PhotoUploadList";
import { UnitNamePreview } from "../components/UnitNamePreview";
import { useRememberCustomUnitNames } from "../hooks/useCustomUnitNames";
import { useOwnershipType } from "../hooks/useOwnershipType";
import { useAssignedUnits, usePropertyDetail } from "../hooks/useProperties";
import {
  useCreateProperty,
  useUpdateProperty,
} from "../hooks/usePropertyMutations";
import {
  localGovernmentAreasOf,
  NIGERIAN_STATES,
} from "../model/nigeriaPlaces";
import {
  createPropertyRequest,
  customUnitNamesByUnitId,
  customUnitNamesOf,
  newPropertyForm,
  previewUnitNames,
  PROPERTY_SERVER_FIELDS,
  PROPERTY_TYPE_OPTIONS,
  propertyFormFromProperty,
  type PropertyFormValues,
  propertyFormSchema,
  type PropertyType,
  UNIT_NAMING_OPTIONS,
  type UnitNaming,
  updatePropertyRequest,
} from "../model/propertyForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

type PropertyDetail = Schema<"LandlordPropertyDetail">;
type AssignedUnit = Schema<"LandlordAssignedUnit">;
type OwnershipType = Schema<"LandlordAccount">["profile"]["ownershipType"];

const PROOF_FILE_KINDS: readonly AcceptedFileKind[] = ["pdf", "image"];
const PHOTO_FILE_KINDS: readonly AcceptedFileKind[] = ["image"];
const MAXIMUM_PHOTO_COUNT = 10;

const STATE_OPTIONS = NIGERIAN_STATES.map((state) => ({
  value: state,
  label: state,
}));

function savedProofName(): string {
  return copy.s113.savedProofName;
}

/** The ids and local keys of the files on screen, to notice a change. */
function fileListSignature(uploads: FileUploads): string {
  return uploads.files.map((file) => file.fileId ?? file.localId).join(",");
}

/**
 * Registers a property inside the estate that invited the landlord, or
 * edits one when the route names a `propertyId` (the pencil on 115). A new
 * property can only take units the estate assigned and that are not in a
 * property yet; with none left the form is replaced by a notice. "I
 * manage this for an owner" starts on for a managing agent.
 */
export function AddPropertyScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"AddProperty">();
  const propertyId = route.params?.propertyId ?? null;
  const isEditing = propertyId !== null;
  const estateName = useLandlordContext()?.estateName ?? "";
  const unallocatedUnitsQuery = useAssignedUnits({
    isUnallocatedOnly: true,
    isEnabled: !isEditing,
  });
  const propertyQuery = usePropertyDetail(propertyId);
  // A new property waits for the ownership type, which sets a default.
  const { ownershipType, isSettled: isOwnershipSettled } =
    useOwnershipType(!isEditing);
  const loadQuery = isEditing ? propertyQuery : unallocatedUnitsQuery;
  const unallocatedUnits = unallocatedUnitsQuery.data;
  const goBack = navigation.canGoBack() ? navigation.goBack : undefined;
  const title = isEditing ? copy.s113.titleEdit : copy.s113.title;

  if (
    isEditing
      ? propertyQuery.data
      : unallocatedUnits && unallocatedUnits.length > 0 && isOwnershipSettled
  ) {
    return (
      <PropertyForm
        estateName={estateName}
        property={isEditing ? (propertyQuery.data ?? null) : null}
        unallocatedUnits={unallocatedUnits ?? []}
        ownershipType={ownershipType}
        onStaleVersion={() => void propertyQuery.refetch()}
        onAllocationChanged={() => void unallocatedUnitsQuery.refetch()}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {loadQuery.isError ? (
        <LoadFailedState
          error={loadQuery.error}
          onRetryPress={() => void loadQuery.refetch()}
          isRetrying={loadQuery.isFetching}
        />
      ) : unallocatedUnits && unallocatedUnits.length === 0 && !isEditing ? (
        // The estate's allocation is used up: nothing can be added.
        <EmptyState
          icon="building"
          title={
            estateName
              ? copy.s113.noUnitsLeft(estateName)
              : copy.s113.noUnitsLeftNoEstate
          }
          action={
            goBack ? { label: copy.common.back, onPress: goBack } : undefined
          }
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s113.loading}>
          <SkeletonBlock height={16} width="70%" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={96} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonKeyValueCard rowCount={2} />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface PropertyFormProps {
  estateName: string;
  /** The property being edited, or `null` for a new one. */
  property: PropertyDetail | null;
  /** New property: the units that can go into it. */
  unallocatedUnits: readonly AssignedUnit[];
  /** From the account; `null` when it is not known (or in edit mode). */
  ownershipType: OwnershipType | null;
  onStaleVersion: () => void;
  onAllocationChanged: () => void;
}

function PropertyForm({
  estateName,
  property,
  unallocatedUnits,
  ownershipType,
  onStaleVersion,
  onAllocationChanged,
}: PropertyFormProps) {
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const createProperty = useCreateProperty();
  const updateProperty = useUpdateProperty();
  const rememberCustomUnitNames = useRememberCustomUnitNames();
  const isOffline = useWritesDisabledOffline();
  const isEditing = property !== null;
  const allocatedCount = unallocatedUnits.length;
  const [isStateSheetOpen, setIsStateSheetOpen] = useState(false);
  const [isAreaSheetOpen, setIsAreaSheetOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [hasTriedToSave, setHasTriedToSave] = useState(false);

  const { control, handleSubmit, formState, setError, setValue } =
    useForm<PropertyFormValues>({
      resolver: zodResolver(propertyFormSchema),
      mode: "onSubmit",
      reValidateMode: "onChange",
      // Only the first render's values are used; a refetch keeps what was typed.
      defaultValues: property
        ? propertyFormFromProperty(property)
        : newPropertyForm(allocatedCount, ownershipType),
    });
  const state = useWatch({ control, name: "state" });
  const unitCount = useWatch({ control, name: "unitCount" });
  const unitNaming = useWatch({ control, name: "unitNaming" });
  const customUnitNames = useWatch({ control, name: "customUnitNames" });

  // The saved files of the first render; later refetches must not re-seed.
  const [savedProofFileId] = useState(property?.ownershipProofFileId);
  const [savedPhotoFileIds] = useState(property?.photoFileIds);
  const savedProofFileIds = useMemo(
    () => (savedProofFileId ? [savedProofFileId] : undefined),
    [savedProofFileId],
  );
  const proof = useFileUploads({
    purpose: "PROOF",
    acceptedKinds: PROOF_FILE_KINDS,
    maximumCount: 1,
    initialFileIds: savedProofFileIds,
    nameForSavedFile: savedProofName,
  });
  const photos = useFileUploads({
    purpose: "PROPERTY_PHOTO",
    acceptedKinds: PHOTO_FILE_KINDS,
    maximumCount: MAXIMUM_PHOTO_COUNT,
    initialFileIds: savedPhotoFileIds,
    nameForSavedFile: copy.s113.photoName,
  });

  const haveFilesChanged =
    fileListSignature(proof) !== (savedProofFileId ?? "") ||
    fileListSignature(photos) !== (savedPhotoFileIds ?? []).join(",");
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty || haveFilesChanged,
  );

  const isSaving = createProperty.isPending || updateProperty.isPending;
  const areaOptions = localGovernmentAreasOf(state);
  const proofFile = proof.files[0];
  const isProofMissing = hasTriedToSave && proof.files.length === 0;

  function showSaveError(error: AppError) {
    if (error.code === "CONFLICT_STALE_VERSION") {
      setSaveMessage(copy.states.staleVersion);
      onStaleVersion();
      return;
    }
    if (error.code === "UNIT_NOT_ASSIGNED_TO_YOU") {
      setSaveMessage(
        estateName
          ? copy.s113.noUnitsLeft(estateName)
          : copy.s113.noUnitsLeftNoEstate,
      );
      onAllocationChanged();
      return;
    }
    if (error.code === "PROPERTY_PHOTO_LIMIT") {
      setSaveMessage(copy.uploads.photoLimit);
      return;
    }
    if (error.code === "VALIDATION_FAILED") {
      let hasFieldError = false;
      for (const fieldName of PROPERTY_SERVER_FIELDS) {
        if (error.fieldIssue(fieldName) !== undefined) {
          hasFieldError = true;
          setError(fieldName, {
            message: error.fieldMessage(fieldName) ?? copy.s113.fieldInvalid,
          });
        }
      }
      if (hasFieldError) {
        return;
      }
    }
    setSaveMessage(
      error.isNetworkError
        ? copy.states.offlineWrite
        : generalErrorMessage(error),
    );
  }

  function save(formValues: PropertyFormValues) {
    setSaveMessage(null);
    if (proof.isUploading || photos.isUploading) {
      setSaveMessage(copy.uploads.stillUploading);
      return;
    }
    const proofFileId = proof.readyFileIds[0];
    if (proofFileId === undefined) {
      // The red dashed button or the failed row says what is wrong.
      return;
    }
    if (photos.hasFailedFile) {
      setSaveMessage(copy.uploads.failed);
      return;
    }
    const files = {
      ownershipProofFileId: proofFileId,
      photoFileIds: photos.readyFileIds,
    };
    const onError = (thrownValue: unknown) =>
      showSaveError(toAppError(thrownValue));

    if (property !== null) {
      updateProperty.mutate(
        {
          propertyId: property.id,
          version: property.version,
          changes: updatePropertyRequest(formValues, files, savedProofFileId),
        },
        {
          onSuccess() {
            allowLeaving();
            destinations.leaveToPropertyDetail({
              propertyId: property.id,
              notice: "propertyUpdated",
            });
          },
          onError,
        },
      );
      return;
    }
    // Custom names belong to units: the first units left to allocate are
    // named in the request, so each name is known to be one unit's.
    const customNamedUnitIds =
      formValues.unitNaming === "CUSTOM"
        ? unallocatedUnits
            .slice(0, formValues.unitCount)
            .map((unallocatedUnit) => unallocatedUnit.unitId)
        : null;
    const request = createPropertyRequest(
      formValues,
      files,
      customNamedUnitIds,
    );
    createProperty.mutate(request, {
      onSuccess(createdProperty) {
        if (customNamedUnitIds !== null) {
          // Saved with each unit's details on 116 (the contract takes a
          // unit's name only with its listing).
          rememberCustomUnitNames(
            customUnitNamesByUnitId(formValues, customNamedUnitIds),
          );
        }
        allowLeaving();
        navigation.replace("PropertyAdded", {
          propertyId: createdProperty.id,
          name: createdProperty.name,
          street: createdProperty.street,
          areaLga: createdProperty.areaLga,
          type: createdProperty.type,
          unitCount: createdProperty.unitCount ?? formValues.unitCount,
          rentRollKobo:
            createdProperty.expectedKobo && createdProperty.expectedKobo > 0
              ? createdProperty.expectedKobo
              : undefined,
        });
      },
      onError,
    });
  }

  const submit = handleSubmit(save, announceFirstInvalidField);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={isEditing ? copy.s113.saveChanges : copy.s113.save}
            disabled={isOffline}
            isLoading={isSaving}
            onPress={() => {
              setHasTriedToSave(true);
              void submit();
            }}
          />
        </View>
      }
    >
      <HeaderBar
        title={isEditing ? copy.s113.titleEdit : copy.s113.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <View style={styles.content}>
        {isEditing ? null : (
          <AppText tone="secondary">{copy.s113.intro}</AppText>
        )}

        <SectionHeading variant="form" title={copy.s113.sectionProperty} />
        <Controller
          control={control}
          name="name"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s113.nameLabel}
              isRequired
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              autoCapitalize="words"
              helperText={copy.s113.nameHint}
              error={fieldState.error?.message}
            />
          )}
        />
        <View style={styles.labelled}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s113.typeLabel}
            <AppText variant="label" tone="deny">
              {" *"}
            </AppText>
          </AppText>
          <Controller
            control={control}
            name="type"
            render={({ field }) => (
              <ChipGroup<PropertyType>
                accessibilityLabel={copy.s113.typeLabel}
                options={PROPERTY_TYPE_OPTIONS}
                value={field.value}
                isDisabled={isSaving}
                onChangeValue={field.onChange}
              />
            )}
          />
        </View>
        <LockedField
          label={copy.s113.estateLabel}
          value={estateName}
          helperText={copy.s113.estateHint}
        />
        <Controller
          control={control}
          name="street"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s113.streetLabel}
              isRequired
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              autoCapitalize="words"
              autoComplete="street-address"
              error={fieldState.error?.message}
            />
          )}
        />
        <View style={styles.columns}>
          <View style={styles.column}>
            <Controller
              control={control}
              name="areaLga"
              render={({ field, fieldState }) =>
                areaOptions ? (
                  <>
                    <PickerField
                      label={copy.s113.areaLabel}
                      isRequired
                      value={field.value || undefined}
                      placeholder={copy.s113.areaPlaceholder}
                      isDisabled={isSaving}
                      error={fieldState.error?.message}
                      onPress={() => setIsAreaSheetOpen(true)}
                    />
                    <OptionPickerSheet
                      isOpen={isAreaSheetOpen}
                      onClose={() => setIsAreaSheetOpen(false)}
                      title={copy.s113.areaSheetTitle}
                      options={areaOptions.map((area) => ({
                        value: area,
                        label: area,
                      }))}
                      selectedValue={field.value}
                      onSelect={field.onChange}
                      searchLabel={copy.s113.searchLabel}
                      noMatchText={copy.s113.noMatch}
                    />
                  </>
                ) : (
                  // No bundled areas for this state: typed by hand.
                  <TextField
                    label={copy.s113.areaLabel}
                    isRequired
                    value={field.value}
                    onChangeText={field.onChange}
                    onBlur={field.onBlur}
                    ref={field.ref}
                    editable={!isSaving}
                    autoCapitalize="words"
                    error={fieldState.error?.message}
                  />
                )
              }
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="state"
              render={({ field, fieldState }) => (
                <>
                  <PickerField
                    label={copy.s113.stateLabel}
                    isRequired
                    value={field.value || undefined}
                    isDisabled={isSaving}
                    error={fieldState.error?.message}
                    onPress={() => setIsStateSheetOpen(true)}
                  />
                  <OptionPickerSheet
                    isOpen={isStateSheetOpen}
                    onClose={() => setIsStateSheetOpen(false)}
                    title={copy.s113.stateSheetTitle}
                    options={STATE_OPTIONS}
                    selectedValue={field.value}
                    onSelect={(chosenState) => {
                      if (chosenState !== field.value) {
                        field.onChange(chosenState);
                        // The area belongs to the state it was chosen in.
                        setValue("areaLga", "", { shouldDirty: true });
                      }
                    }}
                    searchLabel={copy.s113.searchLabel}
                    noMatchText={copy.s113.noMatch}
                  />
                </>
              )}
            />
          </View>
        </View>

        <SectionHeading
          variant="form"
          title={copy.s113.sectionUnits}
          note={isEditing ? copy.s113.unitsFixedHint : copy.s113.unitsNote}
        />
        {property !== null ? (
          // Edit mode: the units and their names are fixed.
          <UnitNamePreview
            accessibilityLabel={copy.s113.namingPreviewLabel}
            unitNames={property.units.map((unit) => unit.displayName)}
          />
        ) : (
          <>
            <Card>
              <Controller
                control={control}
                name="unitCount"
                render={({ field }) => (
                  <Stepper
                    label={copy.s113.unitCountLabel}
                    detail={copy.s113.unitCountDetail(allocatedCount)}
                    value={field.value}
                    onChangeValue={field.onChange}
                    minimum={1}
                    maximum={Math.max(1, allocatedCount)}
                    decreaseAccessibilityLabel={copy.s113.decreaseUnitCount}
                    increaseAccessibilityLabel={copy.s113.increaseUnitCount}
                    isDisabled={isSaving}
                  />
                )}
              />
            </Card>
            <View style={styles.labelled}>
              <AppText variant="label" weight="semiBold" tone="label">
                {copy.s113.namingLabel}
                <AppText variant="label" tone="deny">
                  {" *"}
                </AppText>
              </AppText>
              <Controller
                control={control}
                name="unitNaming"
                render={({ field }) => (
                  <SegmentedControl<UnitNaming>
                    accessibilityLabel={copy.s113.namingLabel}
                    options={UNIT_NAMING_OPTIONS}
                    value={field.value}
                    isDisabled={isSaving}
                    onChangeValue={field.onChange}
                  />
                )}
              />
              <UnitNamePreview
                accessibilityLabel={copy.s113.namingPreviewLabel}
                unitNames={
                  unitNaming === "CUSTOM"
                    ? customUnitNamesOf(customUnitNames, unitCount)
                    : previewUnitNames(unitNaming, unitCount)
                }
              />
              {unitNaming === "CUSTOM" ? (
                <>
                  {Array.from({ length: unitCount }, (_, unitPosition) => (
                    <Controller
                      key={unitPosition}
                      control={control}
                      name={`customUnitNames.${unitPosition}`}
                      render={({ field, fieldState }) => (
                        <TextField
                          label={copy.s113.customNameLabel(unitPosition + 1)}
                          isRequired
                          value={field.value ?? ""}
                          onChangeText={field.onChange}
                          onBlur={field.onBlur}
                          ref={field.ref}
                          editable={!isSaving}
                          autoCapitalize="words"
                          error={fieldState.error?.message}
                        />
                      )}
                    />
                  ))}
                  <AppText variant="meta" tone="secondary">
                    {copy.s113.customNamingHint}
                  </AppText>
                </>
              ) : null}
            </View>
          </>
        )}

        <SectionHeading variant="form" title={copy.s113.sectionOwnership} />
        <View style={styles.labelled}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s113.proofLabel}
            <AppText variant="label" tone="deny">
              {" *"}
            </AppText>
          </AppText>
          {proofFile ? (
            <UploadedFileRow
              file={proofFile}
              note={copy.s113.proofNote}
              onRetryPress={() => proof.retryFile(proofFile.localId)}
              onRemovePress={() => proof.removeFile(proofFile.localId)}
            />
          ) : (
            <FileUploadZone
              uploads={proof}
              icon="document"
              title={copy.s113.addProof}
              detail={copy.uploads.acceptedTypesAndSize}
              isDisabled={isSaving}
              isInvalid={isProofMissing}
            />
          )}
          {proof.pickFailure || isProofMissing ? (
            <AppText
              variant="label"
              tone="deny"
              accessibilityLiveRegion="polite"
            >
              {proof.pickFailure
                ? uploadFailureMessage(proof.pickFailure)
                : copy.s113.proofRequired}
            </AppText>
          ) : null}
        </View>
        <PhotoUploadList
          label={copy.s113.photosLabel}
          addTitle={copy.s113.addPhotos}
          addDetail={copy.s113.addPhotosDetail}
          photoName={copy.s113.photoName}
          photos={photos}
          isDisabled={isSaving}
        />
        <Card>
          <Controller
            control={control}
            name="managedForOwner"
            render={({ field }) => (
              <ToggleRow
                title={copy.s113.managedTitle}
                detail={copy.s113.managedDetail}
                isOn={field.value}
                onChangeOn={field.onChange}
                isDisabled={isSaving}
              />
            )}
          />
        </Card>
        {saveMessage ? (
          <Banner tone="deny" announce="alert" message={saveMessage} />
        ) : null}
      </View>
      {unsavedChangesPrompt}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 8, paddingBottom: 16 },
  footer: { gap: 8 },
  labelled: { gap: 8 },
  columns: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  column: { flex: 1 },
});
