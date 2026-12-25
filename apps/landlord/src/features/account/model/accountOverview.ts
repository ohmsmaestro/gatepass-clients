import type { Schema } from "@gatepass/api-client";
import { formatNairaCompact, maskAccountLastFour } from "@gatepass/core";
import { copy } from "../../../shared/copy/en";

type AccountSummary = Schema<"LandlordAccount">;
type PayoutAccountSummary = Schema<"LandlordPayoutAccountSummary">;
type SettlementList = Schema<"LandlordSettlementListResponse">;
type ReminderSettings = Schema<"LandlordReminderSettingsResponse">;
type TenantInvite = { status: Schema<"LandlordInviteStatus"> };
type Caretaker = Schema<"LandlordCaretaker">;
type CaretakerPermission = Schema<"LandlordCaretakerPermission">;

/**
 * The grey line under a row of 137: a short skeleton until its data
 * arrives, the words once it has, nothing when the platform cannot say.
 */
export type AccountSubLine =
  | { state: "loading" }
  | { state: "hidden" }
  | { state: "ready"; text: string; isWarning?: boolean };

/** The rows of "Money" and "Tenants & team" on 137. */
export interface AccountOverviewLines {
  payoutAccount: AccountSubLine;
  /** False sends the row to 109 instead of 133. */
  isPayoutAccountSet: boolean;
  settlements: AccountSubLine;
  reminders: AccountSubLine;
  /** The "On" / "Off" pill; `null` until the settings are known. */
  areRemindersOn: boolean | null;
  tenantInvites: AccountSubLine;
  caretakers: AccountSubLine;
}

/** What one of the five separate reads has to offer (gap G-13). */
export interface AccountRead<ReadData> {
  data: ReadData | undefined;
  /** Still fetching for the first time. */
  isPending: boolean;
}

const LOADING: AccountSubLine = { state: "loading" };
const HIDDEN: AccountSubLine = { state: "hidden" };

function ready(text: string, isWarning = false): AccountSubLine {
  return { state: "ready", text, isWarning };
}

/** "December": the current month in Lagos, for "paid out in December". */
export function currentMonthName(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-NG", {
    month: "long",
    timeZone: "Africa/Lagos",
  }).format(now);
}

/** `YYYY-MM` of the current month in Lagos, as `GET /landlord/settlements` takes it. */
export function currentMonthKey(now: Date = new Date()): string {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Africa/Lagos",
  }).formatToParts(now);
  const year = dateParts.find((part) => part.type === "year")?.value ?? "";
  const month = dateParts.find((part) => part.type === "month")?.value ?? "";
  return `${year}-${month}`;
}

function payoutAccountLine(
  maskedAccount: string | null,
  schedule: Schema<"LandlordPayoutSchedule"> | null,
): AccountSubLine {
  if (maskedAccount === null) {
    return ready(copy.s137.payoutNotSetUp, true);
  }
  return ready(
    copy.s137.payoutAccountDetail(
      maskedAccount,
      schedule ? copy.s137.payoutSchedule[schedule] : null,
    ),
  );
}

function paidOutLine(paidOutKobo: number, now: Date): AccountSubLine {
  return ready(
    copy.s137.paidOutInMonth(
      formatNairaCompact(paidOutKobo),
      currentMonthName(now),
    ),
  );
}

function remindersLine(isOn: boolean, tenantCount: number): AccountSubLine {
  return ready(
    isOn ? copy.s137.remindersOnFor(tenantCount) : copy.s137.remindersOffDetail,
  );
}

function invitesLine(waitingCount: number, expiredCount: number) {
  const inviteParts = [
    waitingCount > 0 ? copy.s137.invitesWaiting(waitingCount) : null,
    expiredCount > 0 ? copy.s137.invitesExpired(expiredCount) : null,
  ].filter((invitePart) => invitePart !== null);
  return ready(
    inviteParts.length > 0 ? inviteParts.join(" · ") : copy.s137.invitesNone,
  );
}

/** "can record cash, invite tenants"; empty without a permission. */
export function caretakerPermissionsLabel(
  permissions: readonly CaretakerPermission[],
): string {
  if (permissions.length === 0) {
    return "";
  }
  return copy.s137.caretakerCan(
    permissions.map(
      (permission) => copy.s137.caretakerPermissionPhrase[permission],
    ),
  );
}

function caretakersLine(
  caretakerCount: number,
  firstCaretaker: { firstName: string; permissionsLabel: string } | undefined,
): AccountSubLine {
  if (caretakerCount === 0) {
    return ready(copy.s137.caretakersNone);
  }
  if (firstCaretaker === undefined) {
    return ready(copy.s137.caretakerCount(caretakerCount));
  }
  return ready(
    caretakerCount === 1
      ? copy.s137.caretakerDetail(
          firstCaretaker.firstName,
          firstCaretaker.permissionsLabel,
        )
      : copy.s137.caretakerAndMore(
          firstCaretaker.firstName,
          caretakerCount - 1,
        ),
  );
}

/** Whether any reminder is sent: "Off" only when every switch is off. */
export function areRemindersOn(
  reminderSettings: Schema<"LandlordReminderSettings">,
): boolean {
  return (
    reminderSettings.daysBefore.length > 0 ||
    reminderSettings.onDueDate ||
    reminderSettings.lateEveryDays !== null ||
    reminderSettings.landlordSummaryAfterDays !== null
  );
}

/** Every sub-line still loading: the summary has not answered yet. */
export const loadingAccountOverviewLines: AccountOverviewLines = {
  payoutAccount: LOADING,
  isPayoutAccountSet: true,
  settlements: LOADING,
  reminders: LOADING,
  areRemindersOn: null,
  tenantInvites: LOADING,
  caretakers: LOADING,
};

/** The sub-lines of 137 from `GET /landlord/account` (one request). */
export function linesFromAccountSummary(
  account: AccountSummary,
  now: Date = new Date(),
): AccountOverviewLines {
  return {
    payoutAccount: payoutAccountLine(
      account.payoutBankMasked,
      account.payoutSchedule,
    ),
    isPayoutAccountSet: account.payoutBankMasked !== null,
    settlements: paidOutLine(account.paidOutThisMonthKobo, now),
    reminders: remindersLine(
      account.reminders.on,
      account.reminders.tenantCount,
    ),
    areRemindersOn: account.reminders.on,
    tenantInvites: invitesLine(
      account.invites.waiting,
      account.invites.expired,
    ),
    caretakers: caretakersLine(
      account.caretakerCount,
      account.caretakerSummary,
    ),
  };
}

function lineFromRead<ReadData>(
  read: AccountRead<ReadData>,
  toLine: (data: ReadData) => AccountSubLine,
): AccountSubLine {
  if (read.data !== undefined) {
    return toLine(read.data);
  }
  // A read that failed with nothing saved leaves its row without a sub-line.
  return read.isPending ? LOADING : HIDDEN;
}

interface SeparateAccountReads {
  payoutAccount: AccountRead<PayoutAccountSummary>;
  settlements: AccountRead<SettlementList>;
  reminderSettings: AccountRead<ReminderSettings>;
  tenantInvites: AccountRead<readonly TenantInvite[]>;
  caretakers: AccountRead<readonly Caretaker[]>;
}

/**
 * The same sub-lines from the five separate reads, used while the summary
 * endpoint cannot answer (gap G-13). Each line stands alone: one slow or
 * failed read never holds the others back.
 */
export function linesFromSeparateReads(
  reads: SeparateAccountReads,
  now: Date = new Date(),
): AccountOverviewLines {
  const payoutAccount = reads.payoutAccount.data?.account;
  const reminderSettings = reads.reminderSettings.data;
  return {
    payoutAccount: lineFromRead(reads.payoutAccount, ({ account }) =>
      payoutAccountLine(
        account ? maskAccountLastFour(account.bankName, account.last4) : null,
        account?.schedule ?? null,
      ),
    ),
    isPayoutAccountSet: payoutAccount !== null,
    settlements: lineFromRead(reads.settlements, (settlements) =>
      paidOutLine(settlements.paidOutKobo, now),
    ),
    reminders: lineFromRead(reads.reminderSettings, (settings) =>
      remindersLine(areRemindersOn(settings), settings.stats.tenantCount),
    ),
    areRemindersOn: reminderSettings ? areRemindersOn(reminderSettings) : null,
    tenantInvites: lineFromRead(reads.tenantInvites, (invites) =>
      invitesLine(
        invites.filter((invite) => invite.status === "WAITING").length,
        invites.filter((invite) => invite.status === "EXPIRED").length,
      ),
    ),
    caretakers: lineFromRead(reads.caretakers, (caretakers) => {
      const currentCaretakers = caretakers.filter(
        (caretaker) => caretaker.status !== "REMOVED",
      );
      const firstCaretaker = currentCaretakers[0];
      return caretakersLine(
        currentCaretakers.length,
        firstCaretaker
          ? {
              firstName: firstCaretaker.firstName,
              permissionsLabel: caretakerPermissionsLabel(
                firstCaretaker.permissions,
              ),
            }
          : undefined,
      );
    }),
  };
}

/** What a caretaker may do, as the lines of the card on 137. */
export function caretakerAbilityLines(
  permissions: readonly CaretakerPermission[],
): string[] {
  const orderedPermissions: readonly CaretakerPermission[] = [
    "RECORD_CASH",
    "INVITE_TENANTS",
    "SEE_LEDGER",
  ];
  return [
    copy.s137.caretakerAbility.PORTFOLIO,
    ...orderedPermissions
      .filter((permission) => permissions.includes(permission))
      .map((permission) => copy.s137.caretakerAbility[permission]),
  ];
}
