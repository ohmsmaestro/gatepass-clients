import type { Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  formatDayAndMonth,
  formatNaira,
  maskAccountLastFour,
  todayDayKey,
} from "@gatepass/core";
import { copy } from "../../../shared/copy/en";
import { areRemindersOn } from "./accountOverview";

/** One line of "Keeps running while you’re out" on 149. */
export interface KeepsRunningLine {
  key: "settlement" | "reminders";
  title: string;
  /** Left out when the detail is not known. */
  detail?: string;
}

/** What the phone has saved from earlier screens; every part may be missing. */
export interface SavedAccountAnswers {
  account: Schema<"LandlordAccount"> | undefined;
  dashboard: Schema<"LandlordDashboard"> | undefined;
  payoutAccount: Schema<"LandlordPayoutAccountSummary"> | undefined;
  reminderSettings: Schema<"LandlordReminderSettingsResponse"> | undefined;
}

function payoutDayWords(payoutDayKey: string, now: Date): string {
  const today = todayDayKey(now);
  if (payoutDayKey === today) {
    return copy.s149.payoutToday;
  }
  if (payoutDayKey === addDaysToDayKey(today, 1)) {
    return copy.s149.payoutTomorrow;
  }
  return copy.s149.payoutOn(formatDayAndMonth(payoutDayKey));
}

/**
 * The lines of the card on 149, from saved answers only (no request is
 * made for a sheet that is about to end the session). "Rent still
 * settles" needs a payout account; "Automatic reminders keep going" needs
 * reminders known to be on and at least one tenant. An empty list hides
 * the card.
 */
export function keepsRunningLines(
  saved: SavedAccountAnswers,
  now: Date = new Date(),
): KeepsRunningLine[] {
  const lines: KeepsRunningLine[] = [];

  const savedPayoutAccount = saved.payoutAccount?.account;
  const maskedAccount =
    saved.account?.payoutBankMasked ??
    (savedPayoutAccount
      ? maskAccountLastFour(
          savedPayoutAccount.bankName,
          savedPayoutAccount.last4,
        )
      : null) ??
    saved.dashboard?.nextPayout?.bankMasked ??
    null;
  if (maskedAccount !== null) {
    const nextPayout = saved.dashboard?.nextPayout;
    lines.push({
      key: "settlement",
      title: copy.s149.rentStillSettles(maskedAccount),
      detail: nextPayout
        ? copy.s149.nextPayout(
            formatNaira(nextPayout.amountKobo),
            payoutDayWords(nextPayout.on, now),
          )
        : undefined,
    });
  }

  const isRemindersOn =
    saved.account?.reminders.on ??
    (saved.reminderSettings ? areRemindersOn(saved.reminderSettings) : null);
  const tenantCount =
    saved.account?.reminders.tenantCount ??
    saved.reminderSettings?.stats.tenantCount ??
    saved.dashboard?.units.occupied ??
    0;
  if (isRemindersOn === true && tenantCount > 0) {
    lines.push({
      key: "reminders",
      title: copy.s149.remindersKeepGoing,
      detail: copy.s149.tenantsOnSchedule(tenantCount),
    });
  }

  return lines;
}
