import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { queryKeys } from "./keys";

/**
 * Named invalidation groups (SYSTEM_DESIGN section 10). A mutation hook
 * states its consequences in one line (`afterPassChanged`, …) instead of
 * listing query keys. Groups are added with the features that need them.
 */
function invalidateAll(
  queryClient: QueryClient,
  keyPrefixes: readonly QueryKey[],
): Promise<void> {
  return Promise.all(
    keyPrefixes.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  ).then(() => undefined);
}

export function afterSessionChanged(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: queryKeys.session });
}

/**
 * A pass was created, edited, extended, revoked or restored: the three
 * lists, every pass detail, the form data (recents, reserved codes) and
 * the Home aggregate all read passes.
 */
export function afterPassChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.passLists(tenancyId),
    queryKeys.passDetails(tenancyId),
    queryKeys.passOptions(tenancyId),
    queryKeys.home(tenancyId),
  ]);
}

/**
 * The estate paused or resumed the home's gate access: `suspended` is on
 * every pass (the lists and the open detail), and the pass form, the
 * estate profile and Home say so too.
 */
export function afterGateAccessChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.passLists(tenancyId),
    queryKeys.passDetails(tenancyId),
    queryKeys.passOptions(tenancyId),
    queryKeys.estate(tenancyId),
    queryKeys.home(tenancyId),
  ]);
}

/** A walk-in request was answered: the Home card, the visit log and the lists. */
export function afterWalkInAnswered(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.home(tenancyId),
    queryKeys.passLists(tenancyId),
    queryKeys.visitLists(tenancyId),
  ]);
}

/**
 * Someone checked in or out at the gate: Home, the pass lists and details,
 * event arrivals and the visit log all show it.
 */
export function afterGateActivity(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.home(tenancyId),
    queryKeys.passLists(tenancyId),
    queryKeys.passDetails(tenancyId),
    queryKeys.visitLists(tenancyId),
  ]);
}

/** A notification arrived or was read: every tab of the centre and the Home bell. */
export function afterNotificationsChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.notificationLists(tenancyId),
    queryKeys.home(tenancyId),
  ]);
}

/**
 * A bill was added or changed by someone else (the estate billed a levy,
 * a reminder went out): the bills hub and the checkout.
 */
export function afterBillsChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.bills(tenancyId),
    queryKeys.rentOptions(tenancyId),
  ]);
}

/** A member was invited, edited or removed. */
export function afterHouseholdChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.household(tenancyId)]);
}

/** Terms were accepted or countered, or the agreement was signed. */
export function afterTenancyTermsChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.tenancyDetail(tenancyId),
    queryKeys.home(tenancyId),
  ]);
}

/**
 * A payment reached its end (paid, failed, expired or cancelled): Home,
 * the bills, the checkout, the history, the tenancy card and the wallet
 * all read it.
 */
export function afterPaymentSettled(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.home(tenancyId),
    queryKeys.bills(tenancyId),
    queryKeys.rentOptions(tenancyId),
    queryKeys.paymentHistoryLists(tenancyId),
    queryKeys.tenancyDetail(tenancyId),
    queryKeys.wallet(tenancyId),
  ]);
}

/**
 * A landlord-recorded payment was recorded, confirmed or rejected: the
 * record, the bills, the checkout, the history, Home, the tenancy card and
 * the alerts.
 */
export function afterOffAppAnswered(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.offAppPayments(tenancyId),
    queryKeys.bills(tenancyId),
    queryKeys.rentOptions(tenancyId),
    queryKeys.paymentHistoryLists(tenancyId),
    queryKeys.home(tenancyId),
    queryKeys.tenancyDetail(tenancyId),
    queryKeys.notificationLists(tenancyId),
  ]);
}

/** A report was sent, answered or withdrawn: the case, the receipts and the history. */
export function afterDisputeChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.disputes(tenancyId),
    queryKeys.receipts(tenancyId),
    queryKeys.paymentHistoryLists(tenancyId),
    queryKeys.offAppPayments(tenancyId),
  ]);
}

/**
 * An electricity purchase was delivered or refunded: the purchases, the
 * history, Home ("Power left"), the bills and the wallet.
 */
export function afterPowerPurchaseSettled(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.powerPurchases(tenancyId),
    queryKeys.paymentHistoryLists(tenancyId),
    queryKeys.home(tenancyId),
    queryKeys.bills(tenancyId),
    queryKeys.wallet(tenancyId),
  ]);
}

/** A meter was saved, renamed or removed. */
export function afterMetersChanged(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return invalidateAll(queryClient, [
    queryKeys.meters(tenancyId),
    queryKeys.home(tenancyId),
    queryKeys.bills(tenancyId),
  ]);
}

/** The profile, the phone number, the PIN or a consent changed. */
export function afterAccountChanged(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.me(), queryKeys.consents()]);
}

/** A phone was signed out, or the password changed (which may sign phones out). */
export function afterDevicesChanged(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.devices()]);
}

/**
 * The live connection came back: messages are hints, never the only copy,
 * so everything on screen for this home is read again.
 */
export function afterRealtimeReconnected(
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.tenancy(tenancyId),
    refetchType: "active",
  });
}

/** The list of homes changed: an invite was accepted or a membership was lost. */
export function afterTenancyChanged(queryClient: QueryClient): Promise<void> {
  return invalidateAll(queryClient, [queryKeys.tenancies(), queryKeys.me()]);
}

/**
 * The active home was switched (or lost): everything cached for the
 * previous home leaves memory, so no screen can show another home's data.
 */
export function purgeTenancy(
  queryClient: QueryClient,
  previousTenancyId: string,
): void {
  const tenancyPrefix = queryKeys.tenancy(previousTenancyId);
  void queryClient.cancelQueries({ queryKey: tenancyPrefix });
  queryClient.removeQueries({ queryKey: tenancyPrefix });
}
