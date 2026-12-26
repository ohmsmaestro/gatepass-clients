import { addDaysToDayKey, todayDayKey } from "@gatepass/core";
import type {
  WatchlistAction,
  WatchlistEntry,
  WatchlistLasts,
} from "@/api/interfaces/watchlist";
import { formatDayAndMonth } from "./format";
import type { StatusTone } from "./status";

const LAGOS_NOON_SUFFIX = "T12:00:00+01:00";
const MASK_CHARACTER = "•";

/** Days an entry lasts; `null` is "Permanent". */
export const WATCHLIST_LASTS_DAYS: Record<WatchlistLasts, number | null> = {
  DAYS_7: 7,
  DAYS_30: 30,
  DAYS_90: 90,
  PERMANENT: null,
};

/** "30 days · until 23 Jan", counted from today in estate time. */
export function watchlistLastsLabel(lasts: WatchlistLasts): string {
  const days = WATCHLIST_LASTS_DAYS[lasts];
  if (days === null) {
    return "Permanent";
  }
  const lastDay = addDaysToDayKey(todayDayKey(), days);
  return `${days} days · until ${formatDayAndMonth(`${lastDay}${LAGOS_NOON_SUFFIX}`)}`;
}

/**
 * "Until 23 Jan", "Permanent", "Ended 4 Jan" once it has run out, or
 * "Removed 2 Jan" for an entry taken off the list: its `expiresAt` is
 * still the day it would have ended, so `removedAt` says when it stopped.
 */
export function watchlistLastsText(watchlistEntry: WatchlistEntry): string {
  if (watchlistEntry.status === "REMOVED") {
    return watchlistEntry.removedAt
      ? `Removed ${formatDayAndMonth(watchlistEntry.removedAt)}`
      : "Removed early";
  }
  if (watchlistEntry.status !== "ACTIVE") {
    return watchlistEntry.expiresAt
      ? `Ended ${formatDayAndMonth(watchlistEntry.expiresAt)}`
      : "Ended";
  }
  return watchlistEntry.expiresAt
    ? `Until ${formatDayAndMonth(watchlistEntry.expiresAt)}`
    : "Permanent";
}

/**
 * A phone as the list draws it: "0813 ••• 2291". A value the platform
 * already masked is shown as it came.
 */
export function watchlistPhoneText(phone: string): string {
  if (phone.includes(MASK_CHARACTER)) {
    return phone;
  }
  const digits = phone.replace(/\D/g, "");
  const nationalNumber = digits.startsWith("234")
    ? digits.slice(3)
    : digits.replace(/^0/, "");
  if (nationalNumber.length !== 10) {
    return phone;
  }
  return `0${nationalNumber.slice(0, 3)} ${MASK_CHARACTER.repeat(3)} ${nationalNumber.slice(6)}`;
}

/** "Phone 0813 ••• 2291 · LND 482 KJ"; empty for a name-only entry. */
export function watchlistEntryDescription(
  watchlistEntry: WatchlistEntry,
): string {
  // "Vehicle LSR 119 AA" already says its plate.
  const isPlateInName =
    watchlistEntry.plate !== null &&
    watchlistEntry.nameOrDescription.includes(watchlistEntry.plate);
  return [
    watchlistEntry.phone
      ? `Phone ${watchlistPhoneText(watchlistEntry.phone)}`
      : null,
    isPlateInName ? null : watchlistEntry.plate,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "At the gate": every entry applies at all gates (estate PRD 6.4, D-19). */
export function watchlistActionBadge(action: WatchlistAction): {
  label: string;
  tone: StatusTone;
} {
  return action === "STOP"
    ? { label: "All gates", tone: "danger" }
    : { label: "Warn only", tone: "warning" };
}

const NAME_TITLES: readonly string[] = ["Mr", "Mrs", "Ms", "Dr", "Chief"];

/** "Funmi Adeyemi" → "Funmi A."; a titled name ("Mr Bayo") stays whole. */
export function shortPersonName(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/);
  const firstName = nameParts[0] ?? "";
  if (NAME_TITLES.includes(firstName.replace(".", ""))) {
    return fullName.trim();
  }
  const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : "";
  return lastName ? `${firstName} ${lastName.charAt(0)}.` : firstName;
}

/** "lnd482kj" → "LND482KJ": plates are stored in capitals. */
export function normalizePlate(enteredPlate: string): string {
  return enteredPlate.toUpperCase().replace(/\s+/g, " ").trim();
}

/** "Dispatch rider (unknown)" → "Dispatch rider", for the avatar's initials. */
export function watchlistAvatarName(nameOrDescription: string): string {
  return (
    nameOrDescription.replace(/\([^)]*\)/g, "").trim() || nameOrDescription
  );
}
