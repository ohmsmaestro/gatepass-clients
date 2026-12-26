// 138 · Caretakers (Caretakers.dc.html)
import type { AppError } from "@gatepass/api-client";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  HeaderBar,
  initialsOf,
  ListCard,
  ListRow,
  PhoneField,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  SkeletonListCard,
  StatusPill,
  TextField,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { useProperties } from "../../portfolio";
import { CaretakerManageSheet } from "../components/CaretakerManageSheet";
import { CaretakerPermissionsCard } from "../components/CaretakerPermissionsCard";
import { PropertyChipSelect } from "../components/PropertyChipSelect";
import { useCaretakers, useInviteCaretaker } from "../hooks/useCaretakers";
import {
  buildCreateCaretakerRequest,
  CARETAKER_INVITE_DEFAULT_VALUES,
  CARETAKER_REQUEST_FIELDS,
  caretakerFullName,
  type CaretakerInviteFormValues,
  caretakerInviteFormSchema,
  type CaretakerPropertyOption,
  caretakerStatusPill,
  caretakerSummaryLine,
  listedCaretakers,
  propertyNamesOf,
} from "../model/caretakers";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/**
 * The landlord's caretakers and the form that invites another one for
 * chosen properties with chosen permissions. A caretaker row opens the
 * manage sheet (edit, remove, resend or cancel the invite). A sent invite
 * replaces the screen with 139; back returns to the previous screen, or to
 * the account (137). Only the landlord reaches this screen.
 */
export function CaretakersScreen() {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openAccount);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const caretakersQuery = useCaretakers();
  const propertiesQuery = useProperties();
  const inviteCaretaker = useInviteCaretaker();
  const [managedCaretakerId, setManagedCaretakerId] = useState<string | null>(
    null,
  );
  const [sendProblem, setSendProblem] = useState<AppError | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { control, handleSubmit, formState, setError } =
    useForm<CaretakerInviteFormValues>({
      resolver: zodResolver(caretakerInviteFormSchema),
      mode: "onTouched",
      defaultValues: CARETAKER_INVITE_DEFAULT_VALUES,
    });
  const { errors } = formState;
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty,
  );

  const caretakers = useMemo(
    () => listedCaretakers(caretakersQuery.data ?? []),
    [caretakersQuery.data],
  );
  const properties = useMemo<CaretakerPropertyOption[]>(
    () =>
      (propertiesQuery.data ?? []).map((property) => ({
        id: property.id,
        name: property.name,
      })),
    [propertiesQuery.data],
  );
  const managedCaretaker =
    caretakers.find((caretaker) => caretaker.id === managedCaretakerId) ?? null;
  const isSending = inviteCaretaker.isPending;

  function refresh() {
    setIsRefreshing(true);
    void Promise.all([
      caretakersQuery.refetch(),
      propertiesQuery.refetch(),
    ]).finally(() => setIsRefreshing(false));
  }

  const submit = handleSubmit((formValues) => {
    const caretaker = buildCreateCaretakerRequest(formValues);
    if (caretaker === null) {
      return;
    }
    setSendProblem(null);
    inviteCaretaker.mutate(caretaker, {
      onSuccess(invitedCaretaker) {
        allowLeaving();
        navigation.replace("CaretakerInvited", {
          firstName: invitedCaretaker.caretaker.firstName,
          propertyNames: propertyNamesOf(
            invitedCaretaker.caretaker.propertyIds,
            properties,
          ),
          permissions: invitedCaretaker.caretaker.permissions,
        });
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        switch (error.code) {
          case "CARETAKER_IS_TENANT_OF_UNIT":
            setError("propertyIds", {
              type: "server",
              message: copy.s138.tenantOfUnit,
            });
            return;
          case "PHONE_ALREADY_MEMBER":
            setError("phone", {
              type: "server",
              message: copy.s138.phoneAlreadyMember,
            });
            return;
          case "VALIDATION_FAILED": {
            let hasFieldIssue = false;
            for (const [requestField, formField] of Object.entries(
              CARETAKER_REQUEST_FIELDS,
            )) {
              if (error.fieldIssue(requestField) !== undefined) {
                hasFieldIssue = true;
                setError(formField, {
                  type: "server",
                  message:
                    error.fieldMessage(requestField) ?? copy.s138.fieldInvalid,
                });
              }
            }
            if (!hasFieldIssue) {
              setSendProblem(error);
            }
            return;
          }
          default:
            setSendProblem(error);
        }
      },
    });
  }, announceFirstInvalidField);

  const header = (
    <HeaderBar
      title={copy.s138.title}
      backAccessibilityLabel={copy.common.back}
      onBackPress={goBack}
    />
  );

  if (
    caretakersQuery.data === undefined ||
    propertiesQuery.data === undefined
  ) {
    const failedQuery = caretakersQuery.isError
      ? caretakersQuery
      : propertiesQuery.isError
        ? propertiesQuery
        : null;
    return (
      <Screen>
        {header}
        {failedQuery ? (
          <LoadFailedState
            error={failedQuery.error}
            onRetryPress={() => void failedQuery.refetch()}
            isRetrying={failedQuery.isFetching}
          />
        ) : (
          <View style={styles.content}>
            <SkeletonGroup accessibilityLabel={copy.s138.loading}>
              <SkeletonListCard rowCount={1} />
              <SkeletonBlock height={20} width={160} shape="line" />
              <SkeletonKeyValueCard rowCount={3} />
              <SkeletonListCard rowCount={4} />
            </SkeletonGroup>
          </View>
        )}
      </Screen>
    );
  }

  const hasProperties = properties.length > 0;

  return (
    <Screen
      isScrollable={false}
      contentStyle={fixedHeaderScreenStyle}
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s138.send}
            disabled={isOffline || !hasProperties}
            isLoading={isSending}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      {header}
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        <StaleDataBanner
          error={caretakersQuery.error ?? propertiesQuery.error}
          dataUpdatedAt={Math.min(
            caretakersQuery.dataUpdatedAt,
            propertiesQuery.dataUpdatedAt,
          )}
          onRetryPress={refresh}
        />
        {caretakers.length > 0 ? (
          <ListCard accessibilityLabel={copy.s138.listLabel}>
            {caretakers.map((caretaker) => {
              const fullName = caretakerFullName(caretaker);
              const summaryLine = caretakerSummaryLine(caretaker, properties);
              const statusPill = caretakerStatusPill(caretaker);
              return (
                <ListRow
                  key={caretaker.id}
                  leading={
                    <Avatar
                      initials={initialsOf(fullName)}
                      tone="tint"
                      dimension="compact"
                    />
                  }
                  title={fullName}
                  subtitle={summaryLine}
                  trailing={
                    <StatusPill
                      tone={statusPill.tone}
                      label={statusPill.label}
                    />
                  }
                  accessibilityLabel={`${fullName}, ${summaryLine}, ${statusPill.label}`}
                  onPress={() => setManagedCaretakerId(caretaker.id)}
                />
              );
            })}
          </ListCard>
        ) : null}

        <SectionHeading
          title={copy.s138.addHeading}
          variant="form"
          note={copy.s138.addIntro}
        />
        <View style={styles.columns}>
          <View style={styles.column}>
            <Controller
              control={control}
              name="firstName"
              render={({ field }) => (
                <TextField
                  label={copy.s138.firstNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  autoCapitalize="words"
                  autoComplete="off"
                  error={errors.firstName?.message}
                />
              )}
            />
          </View>
          <View style={styles.column}>
            <Controller
              control={control}
              name="lastName"
              render={({ field }) => (
                <TextField
                  label={copy.s138.lastNameLabel}
                  isRequired
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  editable={!isSending}
                  autoCapitalize="words"
                  autoComplete="off"
                  error={errors.lastName?.message}
                />
              )}
            />
          </View>
        </View>
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <PhoneField
              label={copy.s138.phoneLabel}
              isRequired
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSending}
              helperText={copy.s138.phoneHint}
              error={errors.phone?.message}
            />
          )}
        />

        <View style={styles.labelled}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s138.propertiesLabel}
            <AppText variant="label" tone="deny">
              {" *"}
            </AppText>
          </AppText>
          {hasProperties ? (
            <Controller
              control={control}
              name="propertyIds"
              render={({ field }) => (
                <PropertyChipSelect
                  accessibilityLabel={copy.s138.propertiesLabel}
                  properties={properties}
                  selectedPropertyIds={field.value}
                  onChangeSelectedPropertyIds={field.onChange}
                  isDisabled={isSending}
                />
              )}
            />
          ) : (
            <>
              <AppText variant="bodySmall" tone="secondary">
                {copy.s138.noProperties}
              </AppText>
              <Button
                label={copy.s138.addProperty}
                variant="secondary"
                dimension="small"
                isBlock={false}
                onPress={() => destinations.openAddProperty()}
              />
            </>
          )}
          {errors.propertyIds?.message ? (
            <Banner tone="deny" variant="row" announce="alert">
              {errors.propertyIds.message}
            </Banner>
          ) : null}
        </View>

        <View style={styles.labelled}>
          <AppText
            variant="eyebrow"
            tone="secondary"
            accessibilityRole="header"
          >
            {copy.s138.permissionsHeading}
          </AppText>
          <Controller
            control={control}
            name="permissions"
            render={({ field }) => (
              <CaretakerPermissionsCard
                permissions={field.value}
                onChangePermissions={field.onChange}
                isDisabled={isSending}
              />
            )}
          />
          {errors.permissions?.message ? (
            <Banner tone="deny" variant="row" announce="alert">
              {errors.permissions.message}
            </Banner>
          ) : null}
        </View>

        {sendProblem ? (
          <Banner tone="deny" announce="alert">
            {sendProblem.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(sendProblem)}
          </Banner>
        ) : null}
      </ScrollView>
      <CaretakerManageSheet
        caretaker={managedCaretaker}
        properties={properties}
        onClose={() => setManagedCaretakerId(null)}
        onChanged={(message) => {
          setManagedCaretakerId(null);
          showToast(message);
        }}
        onOutdated={() => void caretakersQuery.refetch()}
      />
      {unsavedChangesPrompt}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 18, paddingTop: 8, paddingBottom: 16 },
  footer: { gap: 8 },
  columns: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  column: { flex: 1 },
  labelled: { gap: 8 },
});
