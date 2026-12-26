// 121 · Tenant invites (TenantInvites.dc.html)
import { formatDayAndDate } from "@gatepass/core";
import {
  Button,
  type ChipOption,
  ChipGroup,
  ConfirmSheet,
  EmptyState,
  Footnote,
  HeaderBar,
  Icon,
  ListCard,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { TenantInviteRow } from "../components/TenantInviteRow";
import { useTenantInvites } from "../hooks/useTenancyQueries";
import {
  useCancelTenantInvite,
  useResendTenantInvite,
} from "../hooks/useTenantInviteMutations";
import {
  filterTenantInvites,
  sortTenantInvites,
  type TenantInvite,
  type TenantInviteFilter,
  tenantInviteFilterFrom,
} from "../model/tenantInviteList";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/**
 * Every invite of the landlord's properties with its status. Waiting and
 * expired invites can be resent or, after a confirmation, cancelled. A
 * caretaker who may not invite tenants sees the list without actions.
 */
export function TenantInvitesScreen() {
  const theme = useTheme();
  const route = useLandlordRoute<"TenantInvites">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openProperties);
  const showToast = useToast();
  const canInvite = useCan("tenant.invite");
  const isOffline = useWritesDisabledOffline();
  const invitesQuery = useTenantInvites();
  const resendInvite = useResendTenantInvite();
  const cancelInvite = useCancelTenantInvite();
  const [filter, setFilter] = useState<TenantInviteFilter>(() =>
    tenantInviteFilterFrom(route.params?.filter),
  );
  const [inviteToCancel, setInviteToCancel] = useState<TenantInvite | null>(
    null,
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const invites = useMemo(
    () => sortTenantInvites(invitesQuery.data ?? []),
    [invitesQuery.data],
  );
  const shownInvites = filterTenantInvites(invites, filter);
  const filterOptions: ChipOption<TenantInviteFilter>[] = [
    { value: "ALL", label: copy.s121.filterAll, count: invites.length },
    {
      value: "WAITING",
      label: copy.labels.inviteStatus.WAITING,
      count: filterTenantInvites(invites, "WAITING").length,
      tone: "check",
    },
    {
      value: "EXPIRED",
      label: copy.labels.inviteStatus.EXPIRED,
      count: filterTenantInvites(invites, "EXPIRED").length,
      tone: "deny",
    },
  ];
  const isBusy = resendInvite.isPending || cancelInvite.isPending;

  function refresh() {
    setIsRefreshing(true);
    void invitesQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function resend(invite: TenantInvite) {
    resendInvite.mutate(invite.id, {
      onSuccess(resentInvite) {
        showToast(copy.s121.resent(formatDayAndDate(resentInvite.expiresAt)));
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        if (error.code === "INVITE_NOT_RESENDABLE") {
          showToast(copy.s121.notResendable);
          void invitesQuery.refetch();
          return;
        }
        showToast(
          error.isNetworkError
            ? copy.states.offlineWrite
            : generalErrorMessage(error),
        );
      },
    });
  }

  function confirmCancel() {
    if (inviteToCancel === null) {
      return;
    }
    cancelInvite.mutate(inviteToCancel.id, {
      onSuccess() {
        setInviteToCancel(null);
        showToast(copy.s121.cancelled);
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        setInviteToCancel(null);
        if (error.code === "INVALID_STATE_TRANSITION") {
          // Accepted or cancelled meanwhile: show what is true now.
          showToast(copy.states.changedWhileAway);
          void invitesQuery.refetch();
          return;
        }
        showToast(
          error.isNetworkError
            ? copy.states.offlineWrite
            : generalErrorMessage(error),
        );
      },
    });
  }

  const inviteButton = canInvite ? (
    <Button
      label={copy.s121.inviteTenant}
      leadingIcon={
        <Icon
          name="plus"
          size={theme.sizes.iconSmall}
          color={theme.colors.actionText}
        />
      }
      onPress={() => destinations.openInviteTenant()}
    />
  ) : null;

  function renderContent() {
    if (invitesQuery.data === undefined) {
      if (invitesQuery.isError) {
        return (
          <LoadFailedState
            error={invitesQuery.error}
            onRetryPress={() => void invitesQuery.refetch()}
            isRetrying={invitesQuery.isFetching}
          />
        );
      }
      return (
        <SkeletonGroup accessibilityLabel={copy.s121.loading}>
          <View style={styles.skeletonChips}>
            <SkeletonBlock height={40} width={72} />
            <SkeletonBlock height={40} width={104} />
            <SkeletonBlock height={40} width={104} />
          </View>
          <SkeletonListCard rowCount={3} />
        </SkeletonGroup>
      );
    }
    if (invites.length === 0) {
      return (
        <>
          <StaleDataBanner
            error={invitesQuery.error}
            dataUpdatedAt={invitesQuery.dataUpdatedAt}
            onRetryPress={() => void invitesQuery.refetch()}
          />
          <EmptyState
            icon="people"
            title={copy.s121.emptyTitle}
            body={copy.s121.emptyBody}
            action={
              canInvite
                ? {
                    label: copy.s121.inviteTenant,
                    onPress: () => destinations.openInviteTenant(),
                  }
                : undefined
            }
          />
        </>
      );
    }
    return (
      <>
        <StaleDataBanner
          error={invitesQuery.error}
          dataUpdatedAt={invitesQuery.dataUpdatedAt}
          onRetryPress={() => void invitesQuery.refetch()}
        />
        <ChipGroup<TenantInviteFilter>
          accessibilityLabel={copy.s121.filterLabel}
          options={filterOptions}
          value={filter}
          onChangeValue={setFilter}
        />
        {canInvite ? <OfflineWriteNotice /> : null}
        {shownInvites.length === 0 ? (
          <EmptyState
            variant="inline"
            title={
              filter === "ALL"
                ? copy.s121.emptyTitle
                : copy.s121.filteredEmpty[filter]
            }
          />
        ) : (
          <ListCard>
            {shownInvites.map((invite) => (
              <TenantInviteRow
                key={invite.id}
                invite={invite}
                canManage={canInvite}
                isResending={
                  resendInvite.isPending && resendInvite.variables === invite.id
                }
                // Resend and cancel are writes: off while offline.
                isBusy={isBusy || isOffline}
                onResendPress={() => resend(invite)}
                onCancelPress={() => setInviteToCancel(invite)}
              />
            ))}
          </ListCard>
        )}
        {inviteButton}
        <Footnote icon="info">{copy.s121.note}</Footnote>
      </>
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={copy.s121.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {renderContent()}
      </ScrollView>
      <ConfirmSheet
        isOpen={inviteToCancel !== null}
        onClose={() => setInviteToCancel(null)}
        title={copy.s121.cancelTitle}
        body={
          inviteToCancel
            ? copy.s121.cancelBody(
                inviteToCancel.firstName,
                inviteToCancel.unitLabel,
              )
            : undefined
        }
        confirmLabel={copy.s121.cancelConfirm}
        cancelLabel={copy.s121.cancelKeep}
        isDestructive
        isConfirming={cancelInvite.isPending}
        onConfirm={confirmCancel}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingTop: 8, paddingBottom: 24 },
  skeletonChips: { flexDirection: "row", gap: 8 },
});
