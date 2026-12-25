import type { Schema } from "@gatepass/api-client";
import { formatDayAndMonth, lagosDayKey } from "@gatepass/core";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../shared/copy/en";

export type TenantInvite = Schema<"LandlordTenantInvite">;
export type TenantInviteStatus = Schema<"LandlordInviteStatus">;

/** The filter chips of 121: all, or one of the two statuses that need action. */
export type TenantInviteFilter = "ALL" | "WAITING" | "EXPIRED";

/** The chip to open on, from the route parameter; other statuses have no chip. */
export function tenantInviteFilterFrom(
  requestedFilter: "ALL" | TenantInviteStatus | undefined,
): TenantInviteFilter {
  return requestedFilter === "WAITING" || requestedFilter === "EXPIRED"
    ? requestedFilter
    : "ALL";
}

export const TENANT_INVITE_STATUS_TONES: Record<
  TenantInviteStatus,
  StatusTone
> = {
  WAITING: "check",
  ACCEPTED: "allow",
  EXPIRED: "deny",
  CANCELLED: "neutral",
};

/** Newest first. */
export function sortTenantInvites(
  invites: readonly TenantInvite[],
): TenantInvite[] {
  return [...invites].sort((firstInvite, secondInvite) =>
    secondInvite.sentAt.localeCompare(firstInvite.sentAt),
  );
}

export function filterTenantInvites(
  invites: readonly TenantInvite[],
  filter: TenantInviteFilter,
): TenantInvite[] {
  return filter === "ALL"
    ? [...invites]
    : invites.filter((invite) => invite.status === filter);
}

/** "Flat 6, Palm Estate · sent today" / "· sent 9 Dec" / "· accepted 3 Dec". */
export function tenantInviteDetail(
  invite: TenantInvite,
  now: Date = new Date(),
): string {
  const place = invite.propertyName
    ? copy.s121.unitAndProperty(invite.unitLabel, invite.propertyName)
    : invite.unitLabel;
  const event =
    invite.status === "ACCEPTED" && invite.acceptedAt
      ? copy.s121.acceptedOn(formatDayAndMonth(invite.acceptedAt))
      : lagosDayKey(invite.sentAt) === lagosDayKey(now)
        ? copy.s121.sentToday
        : copy.s121.sentOn(formatDayAndMonth(invite.sentAt));
  return copy.s121.rowDetail(place, event);
}

/** Waiting and expired invites can be resent or cancelled. */
export function isTenantInviteActionable(invite: TenantInvite): boolean {
  return invite.status === "WAITING" || invite.status === "EXPIRED";
}
