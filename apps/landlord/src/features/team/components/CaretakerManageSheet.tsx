import { formatDayAndDate, formatPhone } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Banner,
  BottomSheet,
  Button,
  initialsOf,
  StatusPill,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import {
  useRemoveCaretaker,
  useResendCaretakerInvite,
  useUpdateCaretaker,
} from "../hooks/useCaretakers";
import {
  type Caretaker,
  type CaretakerPermission,
  type CaretakerPropertyOption,
  caretakerFullName,
  caretakerStatusPill,
  isCaretakerInvited,
  isSameSelection,
  orderedPermissions,
} from "../model/caretakers";
import { CaretakerPermissionsCard } from "./CaretakerPermissionsCard";
import { PropertyChipSelect } from "./PropertyChipSelect";

interface CaretakerManageSheetProps {
  /** The caretaker being managed; `null` closes the sheet. */
  caretaker: Caretaker | null;
  /** The landlord's properties, for the chips. */
  properties: readonly CaretakerPropertyOption[];
  onClose: () => void;
  /**
   * A change went through: the screen closes the sheet and says `message`
   * in a toast (a toast does not show above an open sheet).
   */
  onChanged: (message: string) => void;
  /** The caretaker on screen is out of date: the screen reloads the list. */
  onOutdated: () => void;
}

/** What the sheet says above its buttons after a refused change. */
interface SheetNotice {
  text: string;
  /** Shown under "Properties" instead of above the buttons. */
  isAboutProperties?: boolean;
}

/**
 * The manage sheet of a caretaker row on 138 (not designed, TICKETS
 * LND-204): name, phone, the "Properties" chips, the three permission
 * switches with the locked row, "Save changes", and "Remove caretaker" or,
 * for a caretaker who has not accepted yet, "Resend invite" and "Cancel
 * invite". Removing and cancelling are confirmed inside the sheet.
 */
export function CaretakerManageSheet({
  caretaker,
  properties,
  onClose,
  onChanged,
  onOutdated,
}: CaretakerManageSheetProps) {
  const updateCaretaker = useUpdateCaretaker();
  const removeCaretaker = useRemoveCaretaker();
  const resendInvite = useResendCaretakerInvite();
  const [notice, setNotice] = useState<SheetNotice | null>(null);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  function close() {
    setNotice(null);
    setIsConfirmingRemoval(false);
    onClose();
  }

  function finish(message: string) {
    setNotice(null);
    setIsConfirmingRemoval(false);
    onChanged(message);
  }

  /** Errors every change of the sheet can meet. */
  function showFailure(thrownValue: unknown) {
    const error = toAppError(thrownValue);
    setIsConfirmingRemoval(false);
    if (error.code === "NOT_FOUND") {
      onOutdated();
      finish(copy.caretakerManage.gone);
      return;
    }
    setNotice({
      text: error.isNetworkError
        ? copy.states.offlineWrite
        : generalErrorMessage(error),
    });
  }

  function save(
    managedCaretaker: Caretaker,
    propertyIds: string[],
    permissions: CaretakerPermission[],
  ) {
    setNotice(null);
    updateCaretaker.mutate(
      {
        caretakerId: managedCaretaker.id,
        version: managedCaretaker.version,
        changes: { propertyIds, permissions: orderedPermissions(permissions) },
      },
      {
        onSuccess: () => finish(copy.caretakerManage.saved),
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "CONFLICT_STALE_VERSION") {
            // The list reloads and the sheet shows what is true now.
            setNotice({ text: copy.states.staleVersion });
            onOutdated();
            return;
          }
          if (error.code === "CARETAKER_IS_TENANT_OF_UNIT") {
            setNotice({
              text: copy.s138.tenantOfUnit,
              isAboutProperties: true,
            });
            return;
          }
          showFailure(thrownValue);
        },
      },
    );
  }

  function remove(managedCaretaker: Caretaker) {
    setNotice(null);
    removeCaretaker.mutate(managedCaretaker.id, {
      onSuccess: () =>
        finish(
          isCaretakerInvited(managedCaretaker)
            ? copy.caretakerManage.inviteCancelled
            : copy.caretakerManage.removed(managedCaretaker.firstName),
        ),
      onError: showFailure,
    });
  }

  function resend(managedCaretaker: Caretaker) {
    setNotice(null);
    resendInvite.mutate(managedCaretaker.id, {
      onSuccess: (invitedCaretaker) =>
        finish(
          copy.caretakerManage.resent(
            formatDayAndDate(invitedCaretaker.invite.expiresAt),
          ),
        ),
      onError(thrownValue) {
        if (toAppError(thrownValue).code === "INVITE_NOT_RESENDABLE") {
          setNotice({ text: copy.caretakerManage.notResendable });
          onOutdated();
          return;
        }
        showFailure(thrownValue);
      },
    });
  }

  const isBusy =
    updateCaretaker.isPending ||
    removeCaretaker.isPending ||
    resendInvite.isPending;

  function renderContent(managedCaretaker: Caretaker) {
    const fullName = caretakerFullName(managedCaretaker);
    const isInvited = isCaretakerInvited(managedCaretaker);
    if (isConfirmingRemoval) {
      return (
        <View style={styles.confirmation}>
          <AppText variant="section" accessibilityRole="header">
            {isInvited
              ? copy.caretakerManage.cancelInviteTitle(fullName)
              : copy.caretakerManage.removeTitle(fullName)}
          </AppText>
          <AppText tone="secondary">
            {isInvited
              ? copy.caretakerManage.cancelInviteBody
              : copy.caretakerManage.removeBody}
          </AppText>
          <View style={styles.actions}>
            <Button
              label={
                isInvited
                  ? copy.caretakerManage.cancelInviteConfirm
                  : copy.caretakerManage.removeConfirm
              }
              variant="destructive"
              isLoading={removeCaretaker.isPending}
              onPress={() => remove(managedCaretaker)}
            />
            <Button
              label={
                isInvited
                  ? copy.caretakerManage.cancelInviteKeep
                  : copy.caretakerManage.removeKeep
              }
              variant="secondary"
              disabled={removeCaretaker.isPending}
              onPress={() => setIsConfirmingRemoval(false)}
            />
          </View>
        </View>
      );
    }
    return (
      <CaretakerManageForm
        // A reloaded caretaker (new version) starts the form afresh.
        key={`${managedCaretaker.id}:${managedCaretaker.version}`}
        caretaker={managedCaretaker}
        properties={properties}
        notice={notice}
        isBusy={isBusy}
        isSaving={updateCaretaker.isPending}
        isResending={resendInvite.isPending}
        onSavePress={(propertyIds, permissions) =>
          save(managedCaretaker, propertyIds, permissions)
        }
        onResendPress={() => resend(managedCaretaker)}
        onRemovePress={() => {
          setNotice(null);
          setIsConfirmingRemoval(true);
        }}
      />
    );
  }

  return (
    <BottomSheet
      isOpen={caretaker !== null}
      onClose={close}
      isDismissible={!isBusy}
    >
      {caretaker ? renderContent(caretaker) : null}
    </BottomSheet>
  );
}

interface CaretakerManageFormProps {
  caretaker: Caretaker;
  properties: readonly CaretakerPropertyOption[];
  notice: SheetNotice | null;
  /** A request of the sheet is running: every control waits. */
  isBusy: boolean;
  isSaving: boolean;
  isResending: boolean;
  onSavePress: (
    propertyIds: string[],
    permissions: CaretakerPermission[],
  ) => void;
  onResendPress: () => void;
  onRemovePress: () => void;
}

/** The editable part of the sheet; its choices start from the caretaker. */
function CaretakerManageForm({
  caretaker,
  properties,
  notice,
  isBusy,
  isSaving,
  isResending,
  onSavePress,
  onResendPress,
  onRemovePress,
}: CaretakerManageFormProps) {
  const isOffline = useWritesDisabledOffline();
  const [propertyIds, setPropertyIds] = useState<string[]>(
    caretaker.propertyIds,
  );
  const [permissions, setPermissions] = useState<CaretakerPermission[]>(
    caretaker.permissions,
  );
  const fullName = caretakerFullName(caretaker);
  const isInvited = isCaretakerInvited(caretaker);
  const statusPill = caretakerStatusPill(caretaker);
  const hasChanges =
    !isSameSelection(propertyIds, caretaker.propertyIds) ||
    !isSameSelection(permissions, caretaker.permissions);
  const propertiesError =
    propertyIds.length === 0
      ? copy.s138.propertyRequired
      : notice?.isAboutProperties
        ? notice.text
        : undefined;

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.form}
    >
      <View style={styles.person}>
        <Avatar initials={initialsOf(fullName)} tone="tint" />
        <View style={styles.personText}>
          <AppText variant="section" accessibilityRole="header">
            {fullName}
          </AppText>
          <AppText variant="bodySmall" tone="secondary" selectable>
            {formatPhone(caretaker.phone)}
          </AppText>
        </View>
        <StatusPill tone={statusPill.tone} label={statusPill.label} />
      </View>

      <View style={styles.labelled}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.caretakerManage.propertiesLabel}
        </AppText>
        <PropertyChipSelect
          accessibilityLabel={copy.caretakerManage.propertiesLabel}
          properties={properties}
          selectedPropertyIds={propertyIds}
          onChangeSelectedPropertyIds={setPropertyIds}
          isDisabled={isBusy}
        />
        {propertiesError ? (
          <Banner tone="deny" variant="row" announce="alert">
            {propertiesError}
          </Banner>
        ) : null}
      </View>

      <View style={styles.labelled}>
        <AppText variant="eyebrow" tone="secondary">
          {copy.caretakerManage.permissionsHeading}
        </AppText>
        <CaretakerPermissionsCard
          permissions={permissions}
          onChangePermissions={setPermissions}
          isDisabled={isBusy}
        />
      </View>

      {notice && !notice.isAboutProperties ? (
        <Banner tone="deny" announce="alert">
          {notice.text}
        </Banner>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={copy.caretakerManage.save}
          disabled={
            !hasChanges || propertyIds.length === 0 || isOffline || isBusy
          }
          isLoading={isSaving}
          onPress={() => onSavePress(propertyIds, permissions)}
        />
        <OfflineWriteNotice />
        {isInvited ? (
          <Button
            label={copy.caretakerManage.resend}
            variant="secondary"
            disabled={isOffline || isBusy}
            isLoading={isResending}
            onPress={onResendPress}
          />
        ) : null}
        <Button
          label={
            isInvited
              ? copy.caretakerManage.cancelInvite
              : copy.caretakerManage.remove
          }
          variant="destructiveOutline"
          disabled={isOffline || isBusy}
          onPress={onRemovePress}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  form: { gap: 18, paddingBottom: 8 },
  person: { flexDirection: "row", alignItems: "center", gap: 12 },
  personText: { flex: 1, gap: 2 },
  labelled: { gap: 8 },
  actions: { gap: 10 },
  confirmation: { gap: 12, paddingBottom: 8 },
});
