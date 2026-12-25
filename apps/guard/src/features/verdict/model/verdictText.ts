import {
  firstNameOf,
  formatGateCode,
  formatMinutesOfDay,
  formatTime,
  formatTimeRange,
} from "@gatepass/core";
import { initialsOf } from "@gatepass/mobile-ui";
import type {
  StaffSchedule,
  VerifiedPass,
} from "../../../domain/verifier/verifier";
import { estateDayParts } from "../../../domain/visits/visitRules";
import { copy } from "../../../i18n/en";
import {
  ESTATE_UTC_OFFSET_MINUTES,
  PASS_TYPE_LABEL,
} from "../../../services/gate/gateService";

/** Words the verdict screens build from a pass. Pure formatting, no I/O. */

/** The name on the card: the guest, or what stands in for one. */
export function visitorNameOf(pass: VerifiedPass): string {
  if (pass.guestName !== null) {
    return pass.guestName;
  }
  if (pass.type === "DELIVERY") {
    return copy.pass.dispatchRider;
  }
  if (pass.type === "EVENT") {
    return pass.event?.name ?? copy.event.defaultName;
  }
  return copy.pass.unnamedGuest;
}

export function visitorInitialsOf(pass: VerifiedPass): string {
  return initialsOf(visitorNameOf(pass));
}

export function hostFirstNameOf(pass: VerifiedPass): string {
  return firstNameOf(pass.hostName);
}

export function typeLabelOf(pass: VerifiedPass): string {
  return PASS_TYPE_LABEL[pass.type];
}

/** "2:00 – 6:00 pm" */
export function windowOf(pass: VerifiedPass): string {
  return formatTimeRange(
    pass.validFromMilliseconds,
    pass.validUntilMilliseconds,
  );
}

export function formattedCodeOf(pass: VerifiedPass): string {
  return formatGateCode(pass.gateCode);
}

/** "8:00 am – 2:00 pm" */
export function scheduleHoursOf(schedule: StaffSchedule): string {
  return `${formatMinutesOfDay(schedule.arriveFromMinutes)} – ${formatMinutesOfDay(schedule.leaveByMinutes)}`;
}

const EVERY_DAY_MASK = 0b1111111;
const WEEKDAYS_MASK = 0b0111110;

/** "Tuesday", "Monday to Friday", "Tuesday and Thursday": the days a mask allows. */
export function scheduleDaysOf(schedule: StaffSchedule): string {
  if (schedule.dayMask === EVERY_DAY_MASK) {
    return copy.days.everyDay;
  }
  if (schedule.dayMask === WEEKDAYS_MASK) {
    return copy.days.weekdays;
  }
  // Monday first when read aloud; bit 0 of the mask is Sunday.
  const readingOrder = [1, 2, 3, 4, 5, 6, 0];
  return copy.days.list(
    readingOrder
      .filter((weekday) => ((schedule.dayMask >> weekday) & 1) === 1)
      .map((weekday) => copy.weekdays[weekday] ?? ""),
  );
}

/** The estate's weekday name at a trusted time: "Thursday". */
export function weekdayNameAt(milliseconds: number): string {
  const { weekday } = estateDayParts(milliseconds, ESTATE_UTC_OFFSET_MINUTES);
  return copy.weekdays[weekday] ?? "";
}

/** "0.2": seconds with one decimal, never "0.0". */
export function verifySecondsText(verifyMilliseconds: number): string {
  return Math.max(0.1, verifyMilliseconds / 1000).toFixed(1);
}

export function clockTimeOf(milliseconds: number): string {
  return formatTime(milliseconds);
}
