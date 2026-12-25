import { formatDate } from "@gatepass/core";
import {
  AppText,
  Avatar,
  HeroCard,
  IconButton,
  MoneyText,
  ProgressLine,
  StatusPill,
} from "@gatepass/mobile-ui";
import { onDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { Tenancy } from "../api/tenancyApi";
import { landlordLine, periodPercent } from "../model/tenancyView";

interface TenancyRentHeroProps {
  tenancy: Tenancy;
  onMessageLandlordPress: () => void;
}

/**
 * The dark "Rent" card of 31: the rent of the terms in force, the next due
 * date, how far through the period the home is, and the landlord with the
 * message button.
 */
export function TenancyRentHero({
  tenancy,
  onMessageLandlordPress,
}: TenancyRentHeroProps) {
  const cardCopy = copy.tenancy.card;
  const { period, landlord, terms } = tenancy;
  const daysText = cardCopy.daysOfPeriod(period.daysElapsed, period.daysTotal);
  return (
    <HeroCard accessibilityLabel={cardCopy.rentCardLabel}>
      <View style={styles.titleRow}>
        <AppText variant="bodySmall" tone="secondary">
          {cardCopy.rentLabel[terms.frequency]}
        </AppText>
        {tenancy.nextDueOn ? (
          <StatusPill
            tone="lime"
            label={cardCopy.nextDue(formatDate(tenancy.nextDueOn))}
          />
        ) : null}
      </View>
      <View style={styles.amount}>
        <MoneyText amountKobo={terms.rentKobo} dimension="hero" />
      </View>
      <ProgressLine
        percent={periodPercent(period)}
        tone="paid"
        remainderTone="outstanding"
        accessibilityLabel={daysText}
      />
      <View style={styles.periodRow}>
        <AppText variant="meta" tone="secondary">
          {cardCopy.started(formatDate(period.startsOn))}
        </AppText>
        <AppText variant="meta" tone="secondary">
          {daysText}
        </AppText>
      </View>
      <View
        style={[styles.divider, { backgroundColor: onDarkColors.divider }]}
      />
      <View style={styles.landlordRow}>
        <Avatar initials={landlord.initials} tone="lime" />
        <View style={styles.landlordWords}>
          <AppText variant="body" weight="bold">
            {landlord.name}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {landlordLine(landlord)}
          </AppText>
        </View>
        <IconButton
          icon="chat"
          accessibilityLabel={cardCopy.messageLandlord}
          onPress={onMessageLandlordPress}
        />
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  amount: { marginTop: 8, marginBottom: 14 },
  periodRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  divider: { height: 1, marginVertical: 16 },
  landlordRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  landlordWords: { flex: 1, gap: 2 },
});
