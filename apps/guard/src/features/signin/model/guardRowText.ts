import { formatTime, formatTimeRange } from "@gatepass/core";
import type { GuardPickerRow } from "../../../domain/roster/guardPicker";
import { copy } from "../../../i18n/en";
import type { GuardAvatarTone } from "../../../ui/GuardAvatar";

interface GuardRowText {
  subLine: string;
  avatarTone: GuardAvatarTone;
  pill?: { label: string; tone: "allow" | "neutral" };
  isDimmed: boolean;
}

/** The sub-line, pill and avatar colour of a picker row, as drawn on 70. */
export function guardRowText(row: GuardPickerRow): GuardRowText {
  const shift = row.shift;
  const shiftLine = shift
    ? copy.login.shiftLine(
        shift.gateName,
        formatTimeRange(shift.startsAt, shift.endsAt),
      )
    : copy.login.offToday;

  switch (row.kind) {
    case "dueNow":
      return {
        subLine: shiftLine,
        avatarTone: "green",
        pill: { label: copy.login.dueNow, tone: "allow" },
        isDimmed: false,
      };
    case "onShift":
      return {
        subLine: shiftLine,
        avatarTone: "green",
        pill: { label: copy.login.onShift, tone: "neutral" },
        isDimmed: false,
      };
    case "laterToday":
      return { subLine: shiftLine, avatarTone: "amber", isDimmed: false };
    case "signedOut":
      return {
        subLine: shift
          ? copy.login.signedOutLine(
              shift.templateName,
              formatTime(shift.signedOutAt ?? shift.endsAt),
            )
          : copy.login.offToday,
        avatarTone: "grey",
        isDimmed: true,
      };
    case "relief":
      return {
        subLine: copy.login.offTodayRelief,
        avatarTone: "grey",
        isDimmed: false,
      };
    case "offToday":
      return {
        subLine: copy.login.offToday,
        avatarTone: "grey",
        isDimmed: false,
      };
  }
}
