import { maskAccountLastFour } from "@gatepass/core";
import {
  AppText,
  HeroCard,
  Icon,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, Text, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { PayoutAccount } from "../model/payoutOverview";

interface PayoutAccountCardProps {
  account: PayoutAccount;
  /** "✓ Name matches BVN", or "✓ Matches your verified name" with NIN. */
  nameMatchLabel: string;
  /** "Nothing pending" or "₦600,000 pending"; left out while unknown. */
  pendingText?: string;
}

/**
 * The dark card of 133: the account rent settles to, whether its name
 * matches the verified identity, the schedule and what is waiting.
 */
export function PayoutAccountCard({
  account,
  nameMatchLabel,
  pendingText,
}: PayoutAccountCardProps) {
  return (
    <HeroCard accessibilityLabel={copy.s133.cardEyebrow}>
      <View style={styles.topRow}>
        <AppText variant="eyebrow" tone="secondary">
          {copy.s133.cardEyebrow}
        </AppText>
        {account.nameMatch === "MATCH" ? (
          <StatusPill tone="lime" label={nameMatchLabel} />
        ) : null}
      </View>
      <AccountLines account={account} />
      <CardFooter
        scheduleText={copy.s133.scheduleFootnote[account.schedule]}
        pendingText={pendingText}
      />
    </HeroCard>
  );
}

function AccountLines({ account }: { account: PayoutAccount }) {
  const theme = useTheme();
  return (
    <View style={styles.account}>
      <View style={styles.accountRow}>
        <Icon name="bank" color={theme.colors.textPrimary} />
        <Text
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[
            styles.accountNumber,
            {
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.numeric.bold,
              fontSize: theme.fontSizes.heading,
            },
          ]}
        >
          {maskAccountLastFour(account.bankName, account.last4)}
        </Text>
      </View>
      <AppText variant="bodySmall" weight="semiBold" tone="secondary">
        {account.accountName}
      </AppText>
    </View>
  );
}

interface CardFooterProps {
  scheduleText: string;
  pendingText?: string;
}

function CardFooter({ scheduleText, pendingText }: CardFooterProps) {
  const theme = useTheme();
  return (
    <View style={[styles.footer, { borderTopColor: theme.colors.hairline }]}>
      <AppText variant="meta" tone="secondary" style={styles.footerText}>
        {scheduleText}
      </AppText>
      {pendingText ? (
        <AppText variant="meta" weight="semiBold">
          {pendingText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  account: { gap: 4, paddingTop: 4 },
  accountRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  accountNumber: { flexShrink: 1, fontVariant: ["tabular-nums"] },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 4,
  },
  footerText: { flex: 1 },
});
