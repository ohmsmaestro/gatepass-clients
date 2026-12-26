import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups (SYSTEM_DESIGN section 10). A mutation hook
 * states its consequences in one line instead of listing query keys.
 */
function invalidateAll(
  queryClient: QueryClient,
  keyPrefixes: readonly QueryKey[],
): Promise<void> {
  return Promise.all(
    keyPrefixes.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

export function afterIdentityVerified(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.landlord(landlordProfileId),
  });
}

/** Onboarding, payout account, dashboard and account all read the payout account. */
export function afterPayoutAccountSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.landlord(landlordProfileId),
  });
}

/** A property was added or edited (113). */
export function afterPropertySaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.properties(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.assignedUnitLists(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
    queryKeys.onboarding(landlordProfileId),
    // The payout screen counts verified proofs of ownership.
    queryKeys.payoutAccount(landlordProfileId),
  ]);
}

/** A unit's listing was saved (116). */
export function afterUnitListingSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
  unitId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.unit(landlordProfileId, unitId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A tenant invite was sent, resent or cancelled (119, 121). */
export function afterTenantInviteChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenantInvites(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.unitLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
    queryKeys.account(landlordProfileId),
  ]);
}

/** Terms were proposed, accepted, declined or withdrawn (122, 118). */
export function afterProposalChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenancy(landlordProfileId, tenancyId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A tenancy was set to end, or its ending was withdrawn (124, 118). */
export function afterTenancyEndChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenancy(landlordProfileId, tenancyId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.properties(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A manual reminder went out (118). */
export function afterReminderSent(
  queryClient: QueryClient,
  landlordProfileId: string,
  unitId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.unit(landlordProfileId, unitId),
    queryKeys.reminderLog(landlordProfileId),
  ]);
}

/** The reminder schedule was saved (126). */
export function afterReminderSettingsSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.reminderSettings(landlordProfileId),
    queryKeys.account(landlordProfileId),
    // The next reminder of every unit.
    queryKeys.unitDetails(landlordProfileId),
  ]);
}

/** An off-app payment was recorded or withdrawn (130, 128). */
export function afterOffAppPaymentChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.ledgerLists(landlordProfileId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.tenancyLists(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A dispute was answered (131). */
export function afterDisputeAnswered(
  queryClient: QueryClient,
  landlordProfileId: string,
  disputeId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.dispute(landlordProfileId, disputeId),
    queryKeys.ledgerLists(landlordProfileId),
    queryKeys.unitDetails(landlordProfileId),
    queryKeys.dashboard(landlordProfileId),
  ]);
}

/** A caretaker was invited, changed or removed (138). */
export function afterCaretakerChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.caretakers(landlordProfileId),
    queryKeys.propertyDetails(landlordProfileId),
    queryKeys.account(landlordProfileId),
    queryKeys.payoutAccount(landlordProfileId),
  ]);
}

/** The profile was saved (140): `/auth/me` is reloaded by the hook itself. */
export function afterProfileSaved(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.account(landlordProfileId)]);
}

/** The inbox was read, or a notification arrived (136, pushes). */
export function afterNotificationsChanged(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.notifications(landlordProfileId),
  ]);
}

/**
 * A push arrived while the app is open (SYSTEM_DESIGN section 10, realtime
 * hints): everything the event can have changed is refetched; nothing is
 * navigated.
 */
export function afterPushReceived(
  queryClient: QueryClient,
  landlordProfileId: string,
  notificationType: string,
): Promise<void> {
  const notifications = queryKeys.notifications(landlordProfileId);
  const dashboard = queryKeys.dashboard(landlordProfileId);
  const ledger = queryKeys.ledgerLists(landlordProfileId);
  const units = queryKeys.unitDetails(landlordProfileId);
  const properties = queryKeys.propertyDetails(landlordProfileId);
  if (notificationType === "PAYMENT_RECEIVED") {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      ledger,
      units,
      properties,
    ]);
  }
  // A payment taken back or refunded changes the ledger, its receipt, and
  // the payout it was queued on.
  if (
    notificationType === "PAYMENT_REVERSED_LANDLORD" ||
    notificationType === "PAYMENT_REFUNDED_LANDLORD"
  ) {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      ledger,
      units,
      properties,
      queryKeys.receipts(landlordProfileId),
      queryKeys.settlementLists(landlordProfileId),
    ]);
  }
  if (
    notificationType.startsWith("PAYOUT_") ||
    notificationType === "SETTLEMENT_UPDATED"
  ) {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      queryKeys.settlementLists(landlordProfileId),
      queryKeys.payoutAccount(landlordProfileId),
      queryKeys.receipts(landlordProfileId),
    ]);
  }
  if (notificationType.startsWith("DISPUTE_")) {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      ledger,
      queryKeys.disputes(landlordProfileId),
    ]);
  }
  if (notificationType.startsWith("INVITE_")) {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      units,
      properties,
      queryKeys.tenantInvites(landlordProfileId),
      queryKeys.account(landlordProfileId),
    ]);
  }
  if (notificationType.startsWith("TERMS_")) {
    return invalidateAll(queryClient, [
      notifications,
      units,
      queryKeys.tenancies(landlordProfileId),
    ]);
  }
  if (notificationType.startsWith("OFFAPP_")) {
    return invalidateAll(queryClient, [
      notifications,
      dashboard,
      ledger,
      units,
    ]);
  }
  return invalidateAll(queryClient, [notifications]);
}
