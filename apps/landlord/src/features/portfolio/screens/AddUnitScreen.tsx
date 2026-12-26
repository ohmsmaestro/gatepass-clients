// 116 · Add unit (AddUnit.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import {
  formatMeterNumberInput,
  formatNaira,
  parseNairaInput,
  splitIntoInstalments,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  EmptyState,
  Footnote,
  HeaderBar,
  MoneyField,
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
import { useState } from "react";
import { type Control, Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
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
import {
  type AcceptedFileKind,
  useFileUploads,
} from "../../../shared/uploads/useFileUploads";
import { LockedField } from "../components/LockedField";
import { OptionPickerSheet } from "../components/OptionPickerSheet";
import { PhotoUploadList } from "../components/PhotoUploadList";
import { useLandlordDestinations } from "../../../navigation/destinations";
import {
  useCustomUnitName,
  useForgetCustomUnitName,
} from "../hooks/useCustomUnitNames";
import {
  useAssignedUnits,
  useProperties,
  usePropertyDetail,
  useUnitDetail,
} from "../hooks/useProperties";
import {
  useSaveUnitListing,
  useUpdateProperty,
} from "../hooks/usePropertyMutations";
import {
  DISCO_OPTIONS,
  discoLabel,
  type Furnishing,
  FURNISHING_OPTIONS,
  INSTALMENT_COUNT_OPTIONS,
  type InstalmentCountText,
  OCCUPANCY_OPTIONS,
  type OccupancyChoice,
  RENT_FREQUENCY_OPTIONS,
  type RentFrequency,
  ROOM_LIMITS,
  UNIT_LISTING_SERVER_FIELDS,
  UNIT_TYPE_OPTIONS,
  unitListingFormFromUnit,
  unitListingFormSchema,
  type UnitListingFormValues,
  unitListingRequest,
} from "../model/unitListingForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";
import { isServiceChargeLocked } from "../../../shared/api/pendingContractFields";

type UnitDetail = Schema<"LandlordUnitDetail">;
type PropertyDetail = Schema<"LandlordPropertyDetail">;

const PHOTO_FILE_KINDS: readonly AcceptedFileKind[] = ["image"];
const MAXIMUM_PHOTO_COUNT = 10;
const METER_DISPLAY_LENGTH = "0451 2287 9910 1".length;

/**
 * Sets up one unit the estate assigned: its description, rent and charges,
 * instalment policy, meters and photos. It never creates a unit. Opened
 * with a `unitId` it configures that unit; opened from "Add unit" on 115
 * with only a `propertyId` it takes the property's unit that has no terms
 * yet, asking "Which unit?" when there are several. When every unit of the
 * property is set up and the estate assigned more units that are in no
 * property yet, one of them can be added to this property first and is
 * then set up here (gap G-16).
 */
export function AddUnitScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"AddUnit">();
  const routeUnitId = route.params?.unitId ?? null;
  const destinations = useLandlordDestinations();
  const [chosenPropertyId, setChosenPropertyId] = useState<string | null>(null);
  const [chosenUnitId, setChosenUnitId] = useState<string | null>(null);
  const [isPropertySheetOpen, setIsPropertySheetOpen] = useState(true);
  const [isUnitSheetOpen, setIsUnitSheetOpen] = useState(true);
  const [isAttachSheetOpen, setIsAttachSheetOpen] = useState(false);
  const [attachMessage, setAttachMessage] = useState<string | null>(null);
  const estateName = useLandlordContext()?.estateName ?? "";
  const isOffline = useWritesDisabledOffline();
  const attachUnit = useUpdateProperty();

  // Opened with neither a unit nor a property (the "Add unit" of 119's
  // empty state): the property is chosen first. A single property is taken
  // without asking.
  const isChoosingProperty =
    routeUnitId === null && route.params?.propertyId === undefined;
  const propertiesQuery = useProperties();
  const properties = isChoosingProperty ? propertiesQuery.data : undefined;
  const onlyProperty = properties?.length === 1 ? properties[0] : undefined;
  const routePropertyId =
    route.params?.propertyId ?? chosenPropertyId ?? onlyProperty?.id ?? null;

  // Without a unit, the property's units decide which one is set up.
  const isChoosingUnit = routeUnitId === null && routePropertyId !== null;
  const propertyQuery = usePropertyDetail(routePropertyId);
  const unconfiguredUnits = isChoosingUnit
    ? (propertyQuery.data?.units.filter((unit) => !unit.hasTerms) ?? null)
    : null;
  const onlyUnconfiguredUnit =
    unconfiguredUnits?.length === 1 ? unconfiguredUnits[0] : undefined;
  const unitId =
    routeUnitId ?? chosenUnitId ?? onlyUnconfiguredUnit?.unitId ?? null;

  // Nothing left to set up here: the units the estate assigned that are in
  // no property yet can be added to this one.
  const hasNothingToSetUp =
    isChoosingUnit && unitId === null && unconfiguredUnits?.length === 0;
  const attachableUnitsQuery = useAssignedUnits({
    isUnallocatedOnly: true,
    isEnabled: hasNothingToSetUp,
  });
  const attachableUnits = attachableUnitsQuery.data;

  const unitQuery = useUnitDetail(unitId);
  const unit = unitQuery.data;
  // A unit opened directly names its property itself.
  const unitPropertyQuery = usePropertyDetail(
    routePropertyId === null ? (unit?.propertyId ?? null) : null,
  );
  const property = propertyQuery.data ?? unitPropertyQuery.data ?? null;
  const isPropertyPending =
    (routePropertyId !== null && propertyQuery.isPending) ||
    (routePropertyId === null &&
      unit?.propertyId !== undefined &&
      unitPropertyQuery.isPending);

  if (unit && !isPropertyPending) {
    return (
      <UnitListingForm
        key={unit.unitId}
        unit={unit}
        property={property}
        onStaleVersion={() => void unitQuery.refetch()}
      />
    );
  }

  const goBack = navigation.canGoBack() ? navigation.goBack : undefined;

  /** Adds an assigned unit to the property, then sets it up here. */
  const attachUnitToProperty = (unitIdToAttach: string) => {
    const propertyToExtend = propertyQuery.data;
    if (!propertyToExtend) {
      return;
    }
    setAttachMessage(null);
    attachUnit.mutate(
      {
        propertyId: propertyToExtend.id,
        version: propertyToExtend.version,
        changes: { addUnitIds: [unitIdToAttach] },
      },
      {
        onSuccess: () => setChosenUnitId(unitIdToAttach),
        onError(thrownValue) {
          const attachError = toAppError(thrownValue);
          if (attachError.code === "CONFLICT_STALE_VERSION") {
            setAttachMessage(copy.states.staleVersion);
            void propertyQuery.refetch();
          } else if (attachError.code === "UNIT_NOT_ASSIGNED_TO_YOU") {
            // Taken into another property, or withdrawn by the estate.
            setAttachMessage(copy.states.changedWhileAway);
            void attachableUnitsQuery.refetch();
          } else {
            setAttachMessage(
              attachError.isNetworkError
                ? copy.states.offlineWrite
                : generalErrorMessage(attachError),
            );
          }
        },
      },
    );
  };

  const failedQuery =
    isChoosingProperty && routePropertyId === null && propertiesQuery.isError
      ? propertiesQuery
      : isChoosingUnit && propertyQuery.isError
        ? propertyQuery
        : unitQuery.isError
          ? unitQuery
          : null;
  // Chosen here, the property can be changed when it has nothing to set up.
  const chooseAnotherProperty =
    isChoosingProperty && (properties?.length ?? 0) > 1
      ? () => {
          setChosenPropertyId(null);
          setChosenUnitId(null);
          setIsPropertySheetOpen(true);
          setIsUnitSheetOpen(true);
        }
      : undefined;

  return (
    <Screen>
      <HeaderBar
        title={copy.s116.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {failedQuery ? (
        <LoadFailedState
          error={failedQuery.error}
          onRetryPress={() => void failedQuery.refetch()}
          isRetrying={failedQuery.isFetching}
        />
      ) : properties?.length === 0 ? (
        <EmptyState
          icon="building"
          title={copy.s116.noPropertyTitle}
          body={copy.s116.noPropertyBody}
          action={{
            label: copy.s116.addProperty,
            onPress: () => destinations.openAddProperty(),
          }}
        />
      ) : properties && routePropertyId === null ? (
        <>
          <EmptyState
            icon="building"
            title={copy.s116.whichProperty}
            action={{
              label: copy.s116.chooseProperty,
              onPress: () => setIsPropertySheetOpen(true),
            }}
          />
          <OptionPickerSheet
            isOpen={isPropertySheetOpen}
            onClose={() => setIsPropertySheetOpen(false)}
            title={copy.s116.whichProperty}
            options={properties.map((property) => ({
              value: property.id,
              label: property.name,
              detail: property.street,
            }))}
            selectedValue={null}
            onSelect={setChosenPropertyId}
          />
        </>
      ) : attachUnit.isPending ? (
        <SkeletonGroup accessibilityLabel={copy.s116.attaching}>
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
        </SkeletonGroup>
      ) : hasNothingToSetUp && attachableUnits && attachableUnits.length > 0 ? (
        <>
          <EmptyState
            icon="check"
            title={copy.s116.allSetUp}
            body={copy.s116.attachBody(
              attachableUnits.length,
              propertyQuery.data?.name ?? "",
            )}
            action={
              // Adding the unit is a write: not offered while offline.
              isOffline
                ? undefined
                : {
                    label: copy.s116.attachUnit,
                    onPress: () => setIsAttachSheetOpen(true),
                  }
            }
          />
          <OfflineWriteNotice />
          {attachMessage ? (
            <Banner tone="deny" announce="alert" message={attachMessage} />
          ) : null}
          {chooseAnotherProperty ? (
            <Button
              label={copy.s116.chooseAnotherProperty}
              variant="secondary"
              dimension="medium"
              onPress={chooseAnotherProperty}
            />
          ) : null}
          <OptionPickerSheet
            isOpen={isAttachSheetOpen}
            onClose={() => setIsAttachSheetOpen(false)}
            title={copy.s116.attachSheetTitle}
            options={attachableUnits.map((attachableUnit) => ({
              value: attachableUnit.unitId,
              label: attachableUnit.label,
              detail: attachableUnit.street,
            }))}
            selectedValue={null}
            onSelect={attachUnitToProperty}
          />
        </>
      ) : hasNothingToSetUp &&
        (attachableUnits || attachableUnitsQuery.isError) ? (
        <>
          <EmptyState
            icon="check"
            title={copy.s116.allSetUp}
            action={
              chooseAnotherProperty
                ? {
                    label: copy.s116.chooseAnotherProperty,
                    onPress: chooseAnotherProperty,
                  }
                : goBack
                  ? { label: copy.common.back, onPress: goBack }
                  : undefined
            }
          />
          {attachableUnits ? (
            // Nothing left to add either: the estate's allocation is used up.
            <Footnote icon="info">
              {estateName
                ? copy.s113.noUnitsLeft(estateName)
                : copy.s113.noUnitsLeftNoEstate}
            </Footnote>
          ) : null}
        </>
      ) : unconfiguredUnits &&
        unconfiguredUnits.length > 0 &&
        unitId === null ? (
        <>
          <EmptyState
            icon="building"
            title={copy.s116.whichUnit}
            action={{
              label: copy.s116.chooseUnit,
              onPress: () => setIsUnitSheetOpen(true),
            }}
          />
          <OptionPickerSheet
            isOpen={isUnitSheetOpen}
            onClose={() => setIsUnitSheetOpen(false)}
            title={copy.s116.whichUnit}
            options={unconfiguredUnits.map((unconfiguredUnit) => ({
              value: unconfiguredUnit.unitId,
              label: unconfiguredUnit.displayName,
              detail: copy.labels.bedrooms(unconfiguredUnit.bedrooms),
            }))}
            selectedValue={null}
            onSelect={setChosenUnitId}
          />
        </>
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s116.loading}>
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonBlock height={54} shape="card" />
          <SkeletonKeyValueCard rowCount={3} />
          <SkeletonBlock height={54} shape="card" />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface FieldLabelProps {
  label: string;
}

/** Label of a control that is not a text field, with the required mark. */
function RequiredLabel({ label }: FieldLabelProps) {
  return (
    <AppText variant="label" weight="semiBold" tone="label">
      {label}
      <AppText variant="label" tone="deny">
        {" *"}
      </AppText>
    </AppText>
  );
}

type AmountFieldName = "serviceCharge" | "deposit" | "agencyFee" | "legalFee";

interface OptionalAmountFieldProps {
  control: Control<UnitListingFormValues>;
  name: AmountFieldName;
  label: string;
  suffix?: string;
  isLocked: boolean;
  isDisabled: boolean;
}

/** One of the four optional charges of "Rent & charges". */
function OptionalAmountField({
  control,
  name,
  label,
  suffix,
  isLocked,
  isDisabled,
}: OptionalAmountFieldProps) {
  return (
    <View style={styles.column}>
      <Controller
        control={control}
        name={name}
        render={({ field, fieldState }) => (
          <MoneyField
            label={label}
            value={field.value}
            onChangeValue={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            suffix={suffix}
            isLocked={isLocked}
            editable={!isDisabled}
            error={fieldState.error?.message}
          />
        )}
      />
    </View>
  );
}

interface UnitListingFormProps {
  unit: UnitDetail;
  /** For the locked "Property" field and the way back from 117. */
  property: PropertyDetail | null;
  onStaleVersion: () => void;
}

function UnitListingForm({
  unit,
  property,
  onStaleVersion,
}: UnitListingFormProps) {
  const navigation = useLandlordNavigation();
  const saveUnitListing = useSaveUnitListing();
  const isOffline = useWritesDisabledOffline();
  // Typed on 113 with "Custom" naming; saved with this form.
  const customName = useCustomUnitName(unit.unitId);
  const forgetCustomUnitName = useForgetCustomUnitName();
  const [isTypeSheetOpen, setIsTypeSheetOpen] = useState(false);
  const [isDiscoSheetOpen, setIsDiscoSheetOpen] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  // A unit with a tenant keeps its terms: they change by proposal (122).
  const [areTermsLocked, setAreTermsLocked] = useState(
    unit.occupancy === "OCCUPIED" && unit.tenancy !== undefined,
  );

  const { control, handleSubmit, formState, setError } =
    useForm<UnitListingFormValues>({
      resolver: zodResolver(unitListingFormSchema),
      mode: "onSubmit",
      reValidateMode: "onChange",
      defaultValues: unitListingFormFromUnit(unit, customName),
    });
  const enteredRent = useWatch({ control, name: "rent" });
  const instalmentsAllowed = useWatch({ control, name: "instalmentsAllowed" });
  const instalmentCount = useWatch({ control, name: "instalmentCount" });

  // The saved photos of the first render; later refetches must not re-seed.
  const [savedPhotoFileIds] = useState(unit.listing?.photoFileIds);
  const photos = useFileUploads({
    // The contract has no purpose of its own for unit photos.
    purpose: "PROPERTY_PHOTO",
    acceptedKinds: PHOTO_FILE_KINDS,
    maximumCount: MAXIMUM_PHOTO_COUNT,
    initialFileIds: savedPhotoFileIds,
    nameForSavedFile: copy.s116.photoName,
  });
  const havePhotosChanged =
    photos.files.map((photo) => photo.fileId ?? photo.localId).join(",") !==
    (savedPhotoFileIds ?? []).join(",");
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty || havePhotosChanged,
  );

  const isSaving = saveUnitListing.isPending;
  const rentKobo = parseNairaInput(enteredRent);
  const largestInstalmentKobo =
    rentKobo !== null && rentKobo > 0
      ? splitIntoInstalments(rentKobo, Number(instalmentCount))[0]
      : undefined;

  function showSaveError(error: AppError) {
    if (error.code === "UNIT_TERMS_LOCKED") {
      setAreTermsLocked(true);
      setSaveMessage(copy.s116.termsLocked);
      return;
    }
    if (error.code === "CONFLICT_STALE_VERSION") {
      setSaveMessage(copy.states.staleVersion);
      onStaleVersion();
      return;
    }
    if (error.code === "PROPERTY_PHOTO_LIMIT") {
      setSaveMessage(copy.uploads.photoLimit);
      return;
    }
    if (error.code === "VALIDATION_FAILED") {
      let hasFieldError = false;
      for (const [requestField, formField] of Object.entries(
        UNIT_LISTING_SERVER_FIELDS,
      )) {
        if (error.fieldIssue(requestField) !== undefined) {
          hasFieldError = true;
          setError(formField, {
            message: error.fieldMessage(requestField) ?? copy.s116.fieldInvalid,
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

  function save(formValues: UnitListingFormValues) {
    setSaveMessage(null);
    if (photos.isUploading) {
      setSaveMessage(copy.uploads.stillUploading);
      return;
    }
    if (photos.hasFailedFile) {
      setSaveMessage(copy.uploads.failed);
      return;
    }
    saveUnitListing.mutate(
      {
        unitId: unit.unitId,
        // `If-Match` only once a listing exists; the first save sends none.
        version: unit.listing?.version ?? null,
        listing: unitListingRequest(formValues, photos.readyFileIds),
      },
      {
        onSuccess(savedListing) {
          forgetCustomUnitName(unit.unitId);
          allowLeaving();
          navigation.replace("UnitAdded", {
            unitId: unit.unitId,
            unitName: savedListing.displayName,
            propertyId: property?.id ?? unit.propertyId,
            propertyName: property?.name,
            bedrooms: savedListing.bedrooms ?? formValues.bedrooms,
            furnishing: savedListing.furnishing,
            rentKobo: savedListing.rentKobo ?? 0,
            rentFrequency: savedListing.rentFrequency,
            instalmentsAllowed: savedListing.instalmentsAllowed,
            instalmentCount: savedListing.instalmentCount,
            // Kept on the phone only (gap G-15): it words the next step.
            isOccupied: formValues.occupancy === "OCCUPIED",
          });
        },
        onError: (thrownValue) => showSaveError(toAppError(thrownValue)),
      },
    );
  }

  const submit = handleSubmit(save, announceFirstInvalidField);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s116.save}
            disabled={isOffline}
            isLoading={isSaving}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s116.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <View style={styles.content}>
        <LockedField
          label={copy.s116.propertyLabel}
          value={property ? `${property.name} · ${property.street}` : ""}
        />
        <Controller
          control={control}
          name="displayName"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s116.nameLabel}
              isRequired
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              helperText={copy.s116.nameHint}
              error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="unitType"
          render={({ field, fieldState }) => (
            <>
              <PickerField
                label={copy.s116.typeLabel}
                isRequired
                value={field.value || undefined}
                placeholder={copy.s116.typePlaceholder}
                isDisabled={isSaving}
                error={fieldState.error?.message}
                onPress={() => setIsTypeSheetOpen(true)}
              />
              <OptionPickerSheet
                isOpen={isTypeSheetOpen}
                onClose={() => setIsTypeSheetOpen(false)}
                title={copy.s116.typeSheetTitle}
                options={UNIT_TYPE_OPTIONS}
                selectedValue={field.value}
                onSelect={field.onChange}
              />
            </>
          )}
        />
        <Card>
          <View style={styles.steppers}>
            <Controller
              control={control}
              name="bedrooms"
              render={({ field }) => (
                <Stepper
                  label={copy.s116.bedrooms}
                  value={field.value}
                  onChangeValue={field.onChange}
                  minimum={ROOM_LIMITS.bedrooms.minimum}
                  maximum={ROOM_LIMITS.bedrooms.maximum}
                  decreaseAccessibilityLabel={copy.s116.decrease(
                    copy.s116.bedrooms,
                  )}
                  increaseAccessibilityLabel={copy.s116.increase(
                    copy.s116.bedrooms,
                  )}
                  isDisabled={isSaving}
                />
              )}
            />
            <Controller
              control={control}
              name="bathrooms"
              render={({ field }) => (
                <Stepper
                  label={copy.s116.bathrooms}
                  value={field.value}
                  onChangeValue={field.onChange}
                  minimum={ROOM_LIMITS.bathrooms.minimum}
                  maximum={ROOM_LIMITS.bathrooms.maximum}
                  decreaseAccessibilityLabel={copy.s116.decrease(
                    copy.s116.bathrooms,
                  )}
                  increaseAccessibilityLabel={copy.s116.increase(
                    copy.s116.bathrooms,
                  )}
                  isDisabled={isSaving}
                />
              )}
            />
            <Controller
              control={control}
              name="toilets"
              render={({ field }) => (
                <Stepper
                  label={copy.s116.toilets}
                  value={field.value}
                  onChangeValue={field.onChange}
                  minimum={ROOM_LIMITS.toilets.minimum}
                  maximum={ROOM_LIMITS.toilets.maximum}
                  decreaseAccessibilityLabel={copy.s116.decrease(
                    copy.s116.toilets,
                  )}
                  increaseAccessibilityLabel={copy.s116.increase(
                    copy.s116.toilets,
                  )}
                  isDisabled={isSaving}
                />
              )}
            />
          </View>
        </Card>
        <View style={styles.labelled}>
          <RequiredLabel label={copy.s116.furnishingLabel} />
          <Controller
            control={control}
            name="furnishing"
            render={({ field }) => (
              <SegmentedControl<Furnishing>
                accessibilityLabel={copy.s116.furnishingLabel}
                options={FURNISHING_OPTIONS}
                value={field.value}
                isDisabled={isSaving}
                onChangeValue={field.onChange}
              />
            )}
          />
        </View>

        <SectionHeading
          variant="form"
          title={copy.s116.sectionRent}
          note={copy.s116.rentNote}
        />
        {areTermsLocked ? (
          <Banner tone="check" icon="lock" message={copy.s116.termsLocked} />
        ) : null}
        <Controller
          control={control}
          name="rent"
          render={({ field, fieldState }) => (
            <MoneyField
              label={copy.s116.rentLabel}
              isRequired
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              isLocked={areTermsLocked}
              editable={!isSaving}
              error={fieldState.error?.message}
            />
          )}
        />
        <View style={styles.labelled}>
          <RequiredLabel label={copy.s116.frequencyLabel} />
          <Controller
            control={control}
            name="rentFrequency"
            render={({ field }) => (
              <SegmentedControl<RentFrequency>
                accessibilityLabel={copy.s116.frequencyLabel}
                options={RENT_FREQUENCY_OPTIONS}
                value={field.value}
                isDisabled={isSaving || areTermsLocked}
                onChangeValue={field.onChange}
              />
            )}
          />
        </View>
        <View style={styles.columns}>
          <OptionalAmountField
            control={control}
            name="serviceCharge"
            label={copy.s116.serviceChargeLabel}
            suffix={copy.s116.serviceChargeSuffix}
            // Adopt when contract field lands (LND-151): read-only with a
            // lock where the estate's band sets the service charge.
            isLocked={areTermsLocked || isServiceChargeLocked(unit)}
            isDisabled={isSaving}
          />
          <OptionalAmountField
            control={control}
            name="deposit"
            label={copy.s116.depositLabel}
            isLocked={areTermsLocked}
            isDisabled={isSaving}
          />
        </View>
        <View style={styles.columns}>
          <OptionalAmountField
            control={control}
            name="agencyFee"
            label={copy.s116.agencyFeeLabel}
            isLocked={areTermsLocked}
            isDisabled={isSaving}
          />
          <OptionalAmountField
            control={control}
            name="legalFee"
            label={copy.s116.legalFeeLabel}
            isLocked={areTermsLocked}
            isDisabled={isSaving}
          />
        </View>
        <Card>
          <Controller
            control={control}
            name="instalmentsAllowed"
            render={({ field }) => (
              <ToggleRow
                title={copy.s116.instalmentsTitle}
                detail={copy.s116.instalmentsDetail}
                isOn={field.value}
                onChangeOn={field.onChange}
                isDisabled={isSaving || areTermsLocked}
              />
            )}
          />
        </Card>
        {instalmentsAllowed ? (
          <View style={styles.labelled}>
            <RequiredLabel label={copy.s116.instalmentCountLabel} />
            <Controller
              control={control}
              name="instalmentCount"
              render={({ field }) => (
                <SegmentedControl<InstalmentCountText>
                  accessibilityLabel={copy.s116.instalmentCountLabel}
                  options={INSTALMENT_COUNT_OPTIONS}
                  value={field.value}
                  isDisabled={isSaving || areTermsLocked}
                  onChangeValue={field.onChange}
                />
              )}
            />
            {largestInstalmentKobo !== undefined ? (
              <AppText
                variant="meta"
                tone="secondary"
                accessibilityLiveRegion="polite"
              >
                {copy.s116.instalmentPreview(
                  Number(instalmentCount),
                  formatNaira(largestInstalmentKobo),
                )}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <SectionHeading variant="form" title={copy.s116.sectionMeters} />
        <View style={styles.columns}>
          <View style={styles.wideColumn}>
            <Controller
              control={control}
              name="electricityMeter"
              render={({ field, fieldState }) => (
                <TextField
                  label={copy.s116.electricityLabel}
                  value={field.value}
                  onChangeText={(enteredText) =>
                    field.onChange(formatMeterNumberInput(enteredText))
                  }
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSaving}
                  keyboardType="number-pad"
                  maxLength={METER_DISPLAY_LENGTH}
                  autoComplete="off"
                  error={fieldState.error?.message}
                />
              )}
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="disco"
              render={({ field }) => (
                <>
                  <PickerField
                    label={copy.s116.discoLabel}
                    value={field.value ? discoLabel(field.value) : undefined}
                    placeholder={copy.s116.discoPlaceholder}
                    isDisabled={isSaving}
                    onPress={() => setIsDiscoSheetOpen(true)}
                  />
                  <OptionPickerSheet
                    isOpen={isDiscoSheetOpen}
                    onClose={() => setIsDiscoSheetOpen(false)}
                    title={copy.s116.discoSheetTitle}
                    options={DISCO_OPTIONS}
                    selectedValue={field.value}
                    onSelect={field.onChange}
                  />
                </>
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="waterMeter"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s116.waterLabel}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              keyboardType="number-pad"
              autoComplete="off"
              placeholder={copy.s116.waterPlaceholder}
              error={fieldState.error?.message}
            />
          )}
        />

        <SectionHeading variant="form" title={copy.s116.sectionStatus} />
        <View style={styles.labelled}>
          <RequiredLabel label={copy.s116.occupancyLabel} />
          <Controller
            control={control}
            name="occupancy"
            render={({ field }) => (
              <SegmentedControl<OccupancyChoice>
                accessibilityLabel={copy.s116.occupancyLabel}
                options={OCCUPANCY_OPTIONS}
                value={field.value}
                isDisabled={isSaving}
                onChangeValue={field.onChange}
              />
            )}
          />
        </View>
        <PhotoUploadList
          label={copy.s116.photosLabel}
          addTitle={copy.s116.addPhotos}
          addDetail={copy.s116.addPhotosDetail}
          photoName={copy.s116.photoName}
          photos={photos}
          isDisabled={isSaving}
        />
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
  steppers: { gap: 14 },
  columns: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  column: { flex: 1 },
  wideColumn: { flex: 1.4 },
});
