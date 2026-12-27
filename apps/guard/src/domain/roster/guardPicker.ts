/**
 * Guard picker grouping for 70 · Shift sign-in (GRD-FR-010, GRD-FR-011).
 * Pure: the caller reads the cache and passes the time.
 */
export type GuardRosterStatus =
  "DUE_NOW" | "ON_SHIFT" | "SIGNED_OUT" | "OFF_TODAY" | "RELIEF";

export interface PickerShift {
  gateName: string;
  /** `Day`, `Night`, `Evening`; `null` when the shift has no template. */
  templateName: string | null;
  startsAt: string;
  endsAt: string;
  signedOutAt: string | null;
}

/** A guard as the cache holds it. */
export interface CachedGuard {
  id: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  hasPin: boolean;
  /** `PIN_RESET`: the estate office reset the PIN; an `RST-` code sets the new one. */
  isAwaitingPinReset: boolean;
  isRelief: boolean;
  /** Last answer of `GET /guard/guards`, with the day it was given. */
  pickerSnapshot: {
    dayKey: string;
    rosterStatus: GuardRosterStatus;
    shiftToday: PickerShift | null;
  } | null;
}

/** A rostered shift from the `roster` collection. */
export interface CachedRosterShift {
  guardId: string;
  gateName: string;
  templateName: string | null;
  startsAt: string;
  endsAt: string;
  state: string;
}

export type GuardRowKind =
  "dueNow" | "onShift" | "laterToday" | "signedOut" | "offToday" | "relief";

export interface GuardPickerRow {
  guardId: string;
  firstName: string;
  fullName: string;
  hasPin: boolean;
  isAwaitingPinReset: boolean;
  kind: GuardRowKind;
  shift: PickerShift | null;
}

export interface GuardPicker {
  /** "On today's roster": due now, on shift, later today, signed out. */
  rosteredRows: GuardPickerRow[];
  /** "Everyone else": off today and relief guards. */
  otherRows: GuardPickerRow[];
  /** Every guard who can sign in on this phone, before the search. */
  totalGuardCount: number;
  /** Template of the shift running now (`Day`), for the group title. */
  currentShiftName: string | null;
}

/** How long before its start a shift counts as due. */
const DUE_WINDOW_MILLISECONDS = 60 * 60 * 1000;

/**
 * The artboard's order within "On today's roster" (design note for 70:
 * "Due now", "On shift", the guard rostered later today, then signed out).
 * GRD-132 words it "Due now → later today → On shift"; the drawn order is
 * kept because the same ticket requires the screen to match artboard 70.
 */
const ROSTERED_KIND_ORDER: readonly GuardRowKind[] = [
  "dueNow",
  "onShift",
  "laterToday",
  "signedOut",
];

function rowKindFromSnapshot(
  rosterStatus: GuardRosterStatus,
  shiftToday: { startsAt: string } | null,
  nowMilliseconds: number,
): GuardRowKind {
  const hasShiftToday = shiftToday !== null;
  switch (rosterStatus) {
    case "DUE_NOW":
      // The platform calls every shift of today that can still be begun
      // "due now", and the answer may be hours old: a shift that starts
      // later than the due window is "later today" on the phone's clock.
      return shiftToday !== null &&
        nowMilliseconds <
          Date.parse(shiftToday.startsAt) - DUE_WINDOW_MILLISECONDS
        ? "laterToday"
        : "dueNow";
    case "ON_SHIFT":
      return "onShift";
    case "SIGNED_OUT":
      return "signedOut";
    case "RELIEF":
      return hasShiftToday ? "laterToday" : "relief";
    case "OFF_TODAY":
      // The contract has no status for "rostered later today"; a guard with
      // a shift today who is neither due nor on shift is shown as that.
      return hasShiftToday ? "laterToday" : "offToday";
  }
}

function rowKindFromRoster(
  rosterShift: CachedRosterShift,
  nowMilliseconds: number,
): GuardRowKind {
  if (rosterShift.state === "SIGNED_IN") {
    return "onShift";
  }
  if (rosterShift.state === "COMPLETED") {
    return "signedOut";
  }
  const startsAtMilliseconds = Date.parse(rosterShift.startsAt);
  const endsAtMilliseconds = Date.parse(rosterShift.endsAt);
  if (nowMilliseconds >= endsAtMilliseconds) {
    return "signedOut";
  }
  return nowMilliseconds >= startsAtMilliseconds - DUE_WINDOW_MILLISECONDS
    ? "dueNow"
    : "laterToday";
}

interface BuildGuardPickerInput {
  guards: readonly CachedGuard[];
  rosterShifts: readonly CachedRosterShift[];
  nowMilliseconds: number;
  /** Calendar day of `nowMilliseconds` in the estate's time zone. */
  todayKey: string;
  /** Gives the estate-zone calendar day of a timestamp. */
  dayKeyOf: (timestamp: string) => string;
  searchText: string;
}

/**
 * Builds the two groups. Today's picker answer is used when the phone has
 * one; otherwise the rows are composed from the synced roster, so the list
 * still makes sense on a phone that has been offline since yesterday.
 */
export function buildGuardPicker({
  guards,
  rosterShifts,
  nowMilliseconds,
  todayKey,
  dayKeyOf,
  searchText,
}: BuildGuardPickerInput): GuardPicker {
  const activeGuards = guards.filter((guard) => guard.isActive);
  const allRows = activeGuards.map((guard): GuardPickerRow => {
    const identity = {
      guardId: guard.id,
      firstName: guard.firstName,
      fullName: `${guard.firstName} ${guard.lastName}`.trim(),
      hasPin: guard.hasPin,
      isAwaitingPinReset: guard.isAwaitingPinReset,
    };
    const snapshot = guard.pickerSnapshot;
    if (snapshot !== null && snapshot.dayKey === todayKey) {
      return {
        ...identity,
        kind: rowKindFromSnapshot(
          snapshot.rosterStatus,
          snapshot.shiftToday,
          nowMilliseconds,
        ),
        shift: snapshot.shiftToday,
      };
    }
    const rosterShift = rosterShifts.find(
      (candidateShift) =>
        candidateShift.guardId === guard.id &&
        candidateShift.state !== "CANCELLED" &&
        candidateShift.state !== "DRAFT" &&
        (dayKeyOf(candidateShift.startsAt) === todayKey ||
          (Date.parse(candidateShift.startsAt) <= nowMilliseconds &&
            Date.parse(candidateShift.endsAt) > nowMilliseconds)),
    );
    if (rosterShift === undefined) {
      return {
        ...identity,
        kind: guard.isRelief ? "relief" : "offToday",
        shift: null,
      };
    }
    return {
      ...identity,
      kind: rowKindFromRoster(rosterShift, nowMilliseconds),
      shift: {
        gateName: rosterShift.gateName,
        templateName: rosterShift.templateName,
        startsAt: rosterShift.startsAt,
        endsAt: rosterShift.endsAt,
        signedOutAt: null,
      },
    };
  });

  const currentShiftName =
    allRows.find(
      (row) =>
        (row.kind === "dueNow" || row.kind === "onShift") &&
        row.shift?.templateName,
    )?.shift?.templateName ?? null;

  const normalizedSearch = searchText.trim().toLowerCase();
  const matchingRows =
    normalizedSearch.length === 0
      ? allRows
      : allRows.filter((row) =>
          row.fullName.toLowerCase().includes(normalizedSearch),
        );

  const byName = (firstRow: GuardPickerRow, secondRow: GuardPickerRow) =>
    firstRow.fullName.localeCompare(secondRow.fullName);

  const rosteredRows = matchingRows
    .filter((row) => ROSTERED_KIND_ORDER.includes(row.kind))
    .sort(
      (firstRow, secondRow) =>
        ROSTERED_KIND_ORDER.indexOf(firstRow.kind) -
          ROSTERED_KIND_ORDER.indexOf(secondRow.kind) ||
        byName(firstRow, secondRow),
    );
  const otherRows = matchingRows
    .filter((row) => !ROSTERED_KIND_ORDER.includes(row.kind))
    .sort(byName);

  return {
    rosteredRows,
    otherRows,
    totalGuardCount: allRows.length,
    currentShiftName,
  };
}
