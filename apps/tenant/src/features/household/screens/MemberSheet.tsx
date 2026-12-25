// Not designed (G-13) · Member sheet: permissions, resend and removal, opened from a member card on 58 · Household members (Household.dc.html)
import { formatDayAndMonth } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheetPanel,
  Button,
  ConfirmSheet,
  SkeletonGroup,
  SkeletonListCard,
  ToggleRow,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useHousehold } from "../hooks/useHousehold";
import {
  useRemoveHouseholdMember,
  useResendHouseholdInvite,
  useUpdateHouseholdMember,
} from "../hooks/useHouseholdMutations";
import {
  type MemberPermissionSwitches,
  memberFirstName,
  permissionsFromSwitches,
  switchesFromPermissions,
} from "../model/householdView";

/**
 * One household member, for the tenant on the tenancy: the permission
 * switches (each saves at once), "Resend invite" while the invite waits,
 * and "Remove from household" behind a confirmation.
 */
export function MemberSheet() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"MemberSheet">();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const householdQuery = useHousehold();
  const updateMember = useUpdateHouseholdMember();
  const resendInvite = useResendHouseholdInvite();
  const removeMember = useRemoveHouseholdMember();
  const [isConfirmingRemoval, setConfirmingRemoval] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const member = householdQuery.data?.find(
    (householdMember) =>
      householdMember.id === route.params.memberId &&
      householdMember.status !== "REMOVED",
  );
  const sheetCopy = copy.household.memberSheet;
  const close = () => navigation.goBack();

  if (member === undefined) {
    return (
      <BottomSheetPanel onClose={close}>
        <View style={styles.content}>
          {householdQuery.isPending ? (
            <SkeletonGroup accessibilityLabel={sheetCopy.loadingLabel}>
              <SkeletonListCard rowCount={3} />
            </SkeletonGroup>
          ) : (
            <AppText tone="secondary">
              {householdQuery.isError
                ? generalErrorMessage(toAppError(householdQuery.error))
                : sheetCopy.notFound}
            </AppText>
          )}
          <Button label={copy.common.close} variant="secondary" onPress={close} />
        </View>
      </BottomSheetPanel>
    );
  }

  const firstName = memberFirstName(member);
  const isPending = member.status === "PENDING";
  const switches = switchesFromPermissions(member.permissions);
  const isBusy = removeMember.isPending || resendInvite.isPending;
  const canEdit = isOnline && !isBusy && member.version !== undefined;
  const isInviteExpired = member.invite?.status === "EXPIRED";

  function changeSwitch(changes: Partial<MemberPermissionSwitches>) {
    if (member?.version === undefined) {
      return;
    }
    setActionError(null);
    updateMember.mutate(
      {
        memberId: member.id,
        version: member.version,
        permissions: permissionsFromSwitches({ ...switches, ...changes }),
      },
      {
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          showToast(
            appError.code === "CONFLICT_STALE_VERSION"
              ? sheetCopy.changedElsewhere
              : generalErrorMessage(appError),
          );
        },
      },
    );
  }

  function resend() {
    if (member?.invite === undefined) {
      return;
    }
    setActionError(null);
    resendInvite.mutate(member.invite.id, {
      onSuccess() {
        showToast(sheetCopy.inviteResent(firstName));
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        setActionError(
          appError.code === "INVITE_NOT_RESENDABLE"
            ? sheetCopy.inviteNotResendable
            : generalErrorMessage(appError),
        );
      },
    });
  }

  function remove() {
    if (member === undefined) {
      return;
    }
    setActionError(null);
    removeMember.mutate(member.id, {
      onSuccess() {
        setConfirmingRemoval(false);
        showToast(sheetCopy.removed(firstName));
        navigation.goBack();
      },
      onError(thrownValue) {
        setConfirmingRemoval(false);
        setActionError(generalErrorMessage(toAppError(thrownValue)));
      },
    });
  }

  return (
    <BottomSheetPanel title={member.name} onClose={close} isDismissible={!isBusy}>
      <View style={styles.content}>
        <AppText tone="secondary">
          {isPending
            ? copy.household.list.invitedRole(member.phoneMasked)
            : copy.household.list.memberRole(
                member.relationship,
                member.phoneMasked,
              )}
        </AppText>
        {isPending && member.invite ? (
          <AppText variant="meta" tone="secondary">
            {isInviteExpired
              ? sheetCopy.pendingNoteExpired
              : sheetCopy.pendingNote(formatDayAndMonth(member.invite.expiresAt))}
          </AppText>
        ) : null}
        <View>
          <ToggleRow
            title={sheetCopy.canCreatePasses}
            isOn={switches.canCreatePasses}
            onChangeOn={(canCreatePasses) => changeSwitch({ canCreatePasses })}
            isDisabled={!canEdit}
          />
          <ToggleRow
            title={sheetCopy.getsGateRequests}
            isOn={switches.getsGateRequests}
            onChangeOn={(getsGateRequests) => changeSwitch({ getsGateRequests })}
            isDisabled={!canEdit}
          />
          {/* Granted only once they have joined (D-23). */}
          {!isPending ? (
            <ToggleRow
              title={sheetCopy.canBuyPower}
              isOn={switches.canBuyPower}
              onChangeOn={(canBuyPower) => changeSwitch({ canBuyPower })}
              isDisabled={!canEdit}
            />
          ) : null}
        </View>
        {actionError ? (
          <Banner tone="deny" announce="alert" message={actionError} />
        ) : null}
        {!isOnline ? (
          <AppText variant="meta" tone="secondary">
            {sheetCopy.needsInternet}
          </AppText>
        ) : null}
        {isPending && member.invite ? (
          <Button
            label={sheetCopy.resendInvite}
            variant="secondary"
            isLoading={resendInvite.isPending}
            disabled={!isOnline || isBusy}
            onPress={resend}
          />
        ) : null}
        <Button
          label={sheetCopy.remove}
          variant="destructiveOutline"
          disabled={!isOnline || isBusy}
          onPress={() => setConfirmingRemoval(true)}
        />
      </View>
      <ConfirmSheet
        isOpen={isConfirmingRemoval}
        onClose={() => setConfirmingRemoval(false)}
        title={sheetCopy.removeTitle(firstName)}
        body={sheetCopy.removeBody(tenantContext?.unitLabel ?? "")}
        confirmLabel={sheetCopy.removeConfirm}
        cancelLabel={sheetCopy.keep}
        onConfirm={remove}
        isDestructive
        isConfirming={removeMember.isPending}
      />
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 8 },
});
