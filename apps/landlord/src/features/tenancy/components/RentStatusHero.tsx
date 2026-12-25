import type { Schema } from "@gatepass/api-client";
import {
  formatDayAndMonth,
  formatMonthAndYear,
  formatNairaCompact,
  formatRelativeDay,
  formatRent,
} from "@gatepass/core";
import {
  AppText,
  Button,
  HeroCard,
  Icon,
  InsetLinkRow,
  MoneyText,
  ProgressLine,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { RentHeroState } from "../model/unitDetail";

type UnitDetail = Schema<"LandlordUnitDetail">;

interface RentStatusHeroProps {
  heroState: RentHeroState;
  /** The yearly, quarterly or monthly rent, shown when nothing is owing. */
  rentKobo: number | undefined;
  paidUntil: string | null;
  /** Reminder schedule; the row is left out when the platform sends none. */
  reminders: UnitDetail["rent"];
  /** When the last reminder went out; `null` when none has. */
  lastRemindedAt: string | null;
  /** Leave out for a role that may not change reminders: the row only informs. */
  onRemindersPress?: () => void;
  /** Leave out for a role that may not record cash: the button is removed. */
  onRecordPaymentPress?: () => void;
}

/**
 * The dark "Rent status" card of an occupied unit: charge, chip, amount,
 * sub-line, progress, the reminder row and "Record a cash payment". Paid
 * shows a full bar and neither the reminder row nor the button.
 */
export function RentStatusHero({
  heroState,
  rentKobo,
  paidUntil,
  reminders,
  lastRemindedAt,
  onRemindersPress,
  onRecordPaymentPress,
}: RentStatusHeroProps) {
  const isPaid = heroState.kind === "paid";
  const amountKobo = isPaid ? rentKobo : heroState.charge.amountKobo;

  let chip: { tone: "allow" | "check" | "neutral"; label: string };
  let subLine: string;
  let percentPaid: number;
  if (heroState.kind === "paid") {
    chip = { tone: "allow", label: copy.rentStatus.paid };
    subLine = paidUntil
      ? copy.s118.paidUntil(formatMonthAndYear(paidUntil))
      : copy.s118.nothingOwing;
    percentPaid = 100;
  } else {
    const { charge } = heroState;
    const dueDayAndMonth = formatDayAndMonth(charge.dueOn);
    const paidAmount = formatNairaCompact(charge.paidKobo);
    const fullAmount = formatNairaCompact(charge.amountKobo);
    if (heroState.kind === "late") {
      // The artboard draws lateness on the hero in amber.
      chip = {
        tone: "check",
        label: copy.rentStatus.daysLate(heroState.daysLate),
      };
      subLine =
        charge.paidKobo > 0
          ? copy.s118.wasDuePartPaid(dueDayAndMonth, paidAmount, fullAmount)
          : copy.s118.wasDueNothingPaid(dueDayAndMonth);
      percentPaid = heroState.percentPaid;
    } else if (heroState.kind === "partPaid") {
      chip = { tone: "check", label: copy.rentStatus.partPaid };
      subLine = copy.s118.partPaidOfAmount(paidAmount, fullAmount);
      percentPaid = heroState.percentPaid;
    } else {
      chip = {
        tone: "neutral",
        label:
          heroState.daysUntilDue === 0
            ? copy.rentStatus.dueToday
            : copy.rentStatus.dueInDays(heroState.daysUntilDue),
      };
      subLine = copy.s118.dueOn(dueDayAndMonth);
      percentPaid = 0;
    }
  }

  const reminderDetail = reminders
    ? reminders.nextReminderOn
      ? copy.s118.nextReminder(
          formatDayAndMonth(reminders.nextReminderOn),
          reminders.channels
            .map((channel) => copy.s118.reminderChannel[channel])
            .join(", "),
        )
      : copy.s118.noReminderScheduled
    : null;

  return (
    <HeroCard accessibilityLabel={copy.s118.rentStatus}>
      <View style={styles.labelRow}>
        <AppText variant="label" tone="secondary" style={styles.label}>
          {isPaid ? copy.s118.rent : heroState.charge.label}
        </AppText>
        <StatusPill tone={chip.tone} label={chip.label} />
      </View>
      {amountKobo === undefined ? null : (
        <MoneyText amountKobo={amountKobo} dimension="hero" />
      )}
      <AppText variant="bodySmall" tone="secondary">
        {subLine}
      </AppText>
      <ProgressLine
        percent={percentPaid}
        tone="paid"
        remainderTone="outstanding"
        dimension="regular"
        accessibilityLabel={copy.s118.paymentProgress(percentPaid)}
      />
      {!isPaid && reminderDetail !== null ? (
        <InsetLinkRow
          icon="bell"
          title={
            lastRemindedAt
              ? copy.s118.autoReminded(formatRelativeDay(lastRemindedAt))
              : copy.s118.automaticReminders
          }
          detail={reminderDetail}
          onPress={onRemindersPress}
        />
      ) : null}
      {!isPaid && onRecordPaymentPress ? (
        <RecordPaymentButton onPress={onRecordPaymentPress} />
      ) : null}
    </HeroCard>
  );
}

function RecordPaymentButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Button
      label={copy.s118.recordCashPayment}
      dimension="medium"
      leadingIcon={
        <Icon
          name="plus"
          size={theme.sizes.iconSmall}
          color={theme.colors.actionText}
        />
      }
      onPress={onPress}
    />
  );
}

interface VacantHeroProps {
  rentKobo: number;
  rentFrequency: Schema<"LandlordRentFrequency">;
  /** Leave out for a role that may not invite: the button is removed. */
  onInvitePress?: () => void;
}

/** The hero of a vacant unit with terms: "Vacant", the asking rent, "Invite a tenant". */
export function VacantHero({
  rentKobo,
  rentFrequency,
  onInvitePress,
}: VacantHeroProps) {
  return (
    <HeroCard accessibilityLabel={copy.s118.rentStatus}>
      <View style={styles.labelRow}>
        <AppText variant="label" tone="secondary" style={styles.label}>
          {copy.s118.rent}
        </AppText>
        <StatusPill tone="check" label={copy.s118.vacant} />
      </View>
      <MoneyText amountKobo={rentKobo} dimension="hero" />
      <AppText variant="bodySmall" tone="secondary">
        {formatRent(rentKobo, rentFrequency, "article")}
      </AppText>
      {onInvitePress ? (
        <Button
          label={copy.s118.inviteTenant}
          dimension="medium"
          onPress={onInvitePress}
        />
      ) : null}
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  labelRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flex: 1 },
});
