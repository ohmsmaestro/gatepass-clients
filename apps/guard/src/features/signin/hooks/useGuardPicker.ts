import { lagosDayKey } from "@gatepass/core";
import { useMemo } from "react";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { guardRepository } from "../../../data/repositories/guardRepository";
import {
  type GuardPicker,
  type GuardPickerRow,
  buildGuardPicker,
} from "../../../domain/roster/guardPicker";
import { trustedNow } from "../../../services/clock/trustedClock";

/**
 * The guard picker from the cached guard list and roster. It renders fully
 * offline and updates when a sync changes the tables.
 *
 * `clockTick` is any value that changes when the caller wants "now" read
 * again (the screen gaining focus).
 */
export function useGuardPicker(
  searchText: string,
  clockTick: number = 0,
): GuardPicker {
  const cachedLists = useLiveQuery(["guards", "roster"], () => ({
    guards: guardRepository.list(),
    rosterShifts: guardRepository.rosterShifts(),
  }));

  return useMemo(() => {
    const nowMilliseconds = trustedNow();
    return buildGuardPicker({
      guards: cachedLists.guards,
      rosterShifts: cachedLists.rosterShifts,
      nowMilliseconds,
      todayKey: lagosDayKey(nowMilliseconds),
      dayKeyOf: lagosDayKey,
      searchText,
    });
    // `clockTick` asks for a fresh "now".
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cachedLists, searchText, clockTick]);
}

/** One guard's picker row, for the PIN screen. `null` when the guard is not cached. */
export function useGuardPickerRow(guardId: string): GuardPickerRow | null {
  const picker = useGuardPicker("");
  return (
    [...picker.rosteredRows, ...picker.otherRows].find(
      (row) => row.guardId === guardId,
    ) ?? null
  );
}
