import type { Schema } from "@gatepass/api-client";
import { daysBetweenDayKeys, formatDate, todayDayKey } from "@gatepass/core";
import { copy } from "../../../copy/en";

type HouseholdMember = Schema<"TenantHouseholdMember">;
type Tenancy = Schema<"TenantTenancy">;

/**
 * Everyone in the home: the tenant plus each member who has not been
 * removed (a pending invite counts, as on 58 · Household members).
 */
export function householdPeopleCount(
  members: readonly HouseholdMember[],
): number {
  return 1 + members.filter((member) => member.status !== "REMOVED").length;
}

/** Members (not the tenant) who may make passes. */
export function passMakerCount(members: readonly HouseholdMember[]): number {
  return members.filter(
    (member) =>
      member.status !== "REMOVED" && member.permissions.includes("PASSES"),
  ).length;
}

/** The "Rent due" cell of Me (48): "21 days" over "6 Jan 2027". */
export function rentDueCell(
  nextDueOn: string | null | undefined,
  now: Date = new Date(),
): { value: string; detail: string | undefined } {
  if (!nextDueOn) {
    return { value: copy.profile.me.notKnown, detail: undefined };
  }
  const daysLeft = daysBetweenDayKeys(todayDayKey(now), nextDueOn);
  const value =
    daysLeft < 0
      ? copy.profile.me.rentOverdue
      : daysLeft === 0
        ? copy.profile.me.rentDueToday
        : copy.profile.me.rentDueDays(daysLeft);
  return { value, detail: formatDate(nextDueOn) };
}

/** "Co-signed with Emeka Okafor": the Tenancy row of Me (48). */
export function tenancyRowDetail(tenancy: Tenancy | undefined): string {
  if (tenancy === undefined) {
    return copy.profile.me.tenancyFallback;
  }
  switch (tenancy.agreementStatus) {
    case "CO_SIGNED":
      return copy.profile.me.tenancyCoSigned(tenancy.landlord.name);
    case "AWAITING_TENANT":
      return copy.profile.me.tenancyAwaitingSignature;
    case "NONE":
      return copy.profile.me.tenancyConfirmed(tenancy.landlord.name);
  }
}

/** "House 12 · co-signed": the Tenancy row of Settings (49). */
export function settingsTenancyDetail(
  tenancy: Tenancy | undefined,
  unitLabel: string,
): string | undefined {
  if (tenancy === undefined) {
    return unitLabel || undefined;
  }
  const label = tenancy.unit.label || unitLabel;
  switch (tenancy.agreementStatus) {
    case "CO_SIGNED":
      return copy.profile.settings.tenancyCoSigned(label);
    case "AWAITING_TENANT":
      return copy.profile.settings.tenancyAwaitingSignature(label);
    case "NONE":
      return copy.profile.settings.tenancyConfirmed(label);
  }
}
