import { plural } from "@gatepass/core";
import type {
  Announcement,
  AnnouncementAudiences,
  AudienceRole,
} from "@/api/interfaces/announcements";
import {
  formatAmount,
  formatDayAndMonth,
  lagosDayKey,
} from "@/utils/functions/format";

/** The role chips of "Send to", in the order the design draws them. */
export const AUDIENCE_ROLES: readonly AudienceRole[] = [
  "RESIDENTS",
  "LANDLORDS",
  "GUARDS",
];

const AUDIENCE_ROLE_LABELS: Record<AudienceRole, string> = {
  RESIDENTS: "Residents",
  LANDLORDS: "Landlords",
  GUARDS: "Guards",
};

export function audienceRoleLabel(audienceRole: AudienceRole): string {
  return AUDIENCE_ROLE_LABELS[audienceRole];
}

/** People behind a role chip: "Residents · 212". */
export function audienceRoleCount(
  audiences: AnnouncementAudiences,
  audienceRole: AudienceRole,
): number {
  if (audienceRole === "RESIDENTS") {
    return audiences.residents;
  }
  return audienceRole === "LANDLORDS" ? audiences.landlords : audiences.guards;
}

/** Characters one text message holds, and each part of a longer one. */
const SINGLE_SMS_CHARACTERS = 160;
const SMS_PART_CHARACTERS = 153;
const KOBO_PER_TEN_NAIRA = 1000;
/** Estimates from ₦100 up are rounded to the nearest ₦10. */
const ROUNDED_FROM_KOBO = 10_000;

/** Text messages a message of this length is sent as; at least one. */
export function smsSegmentCount(messageText: string): number {
  const characterCount = messageText.trim().length;
  if (characterCount <= SINGLE_SMS_CHARACTERS) {
    return 1;
  }
  return Math.ceil(characterCount / SMS_PART_CHARACTERS);
}

/**
 * The SMS estimate of the composer: recipients × text messages × the
 * platform's unit cost, to the nearest ₦10 from ₦100 up ("about ₦1,070
 * for 267 people"). The platform bills the real figure (`smsCostKobo`).
 */
export function smsEstimateText(
  recipientCount: number,
  messageText: string,
  smsUnitCostKobo: number,
): string {
  const estimateKobo =
    recipientCount * smsSegmentCount(messageText) * smsUnitCostKobo;
  // A small estimate is shown as it is: rounding ₦4 to the nearest ₦10 says ₦0.
  const roundedKobo =
    estimateKobo < ROUNDED_FROM_KOBO
      ? estimateKobo
      : Math.round(estimateKobo / KOBO_PER_TEN_NAIRA) * KOBO_PER_TEN_NAIRA;
  return `about ${formatAmount(roundedKobo)} for ${plural(recipientCount, "person", "people")}`;
}

/** "Residents, guards": the labels as one phrase, as 196 draws them. */
export function audienceLine(audienceLabels: string[]): string {
  return audienceLabels
    .map((audienceLabel, labelPosition) =>
      labelPosition === 0
        ? audienceLabel
        : `${audienceLabel.charAt(0).toLowerCase()}${audienceLabel.slice(1)}`,
    )
    .join(", ");
}

/** A `YYYY-MM-DD` day as an instant at midday in estate time. */
export function dayKeyAtMidday(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/** Whether a sent announcement is still pinned to the top of the app. */
export function isPinned(announcement: Announcement): boolean {
  return (
    announcement.status === "SENT" &&
    Boolean(announcement.pinUntil) &&
    (announcement.pinUntil ?? "") >= lagosDayKey(new Date())
  );
}

/** "Residents · 19 Dec": who it went to and the day it was sent. */
export function announcementMetaLine(announcement: Announcement): string {
  const audienceText = audienceLine(announcement.audiences);
  return announcement.sentAt
    ? `${audienceText} · ${formatDayAndMonth(announcement.sentAt)}`
    : audienceText;
}
