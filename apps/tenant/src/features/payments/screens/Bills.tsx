// 34 · Bills hub (Bills.dc.html)
import {
  formatDayAndMonth,
  formatNaira,
  maskMeterNumber,
  todayDayKey,
} from "@gatepass/core";
import {
  AppText,
  Button,
  Footnote,
  HeaderBar,
  HeroCard,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  MoneyText,
  Screen,
  SectionHeading,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan } from "../../../lib/access";
import { serverNow } from "../../../lib/serverClock";
import { useMoneyStateStore } from "../../../state/moneyState";
import { OffAppPaymentBanner } from "../../disputes";
import { type Meter, useMeters } from "../../power";
import type { BillCharge, Bills as BillsRecord } from "../api/paymentsApi";
import { PendingPaymentBanner } from "../components/PendingPaymentBanner";
import { useBills } from "../hooks/useBills";
import {
  type DueTone,
  billIconName,
  billsHeroOf,
  billProgressOf,
  dueLabelOf,
  openCharges,
} from "../model/billsView";

const billsCopy = copy.payments.bills;
const ICON_TILE_EDGE = 40;

/** Nothing is billed yet in this home: the hub with no rows. */
const NO_BILLS: BillsRecord = {
  rent: { status: "UP_TO_DATE", paidUntil: null, dueOn: null },
  charges: [],
};

/**
 * Every bill of the home in one list: rent, the estate's charges and
 * prepaid electricity, with what falls due in the next 30 days on top and
 * "Pay all bills" as the shortcut. A household member sees the due dates
 * without amounts and cannot pay.
 */
export function Bills() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const billsQuery = useBills();
  const [isPullRefreshing, setPullRefreshing] = useState(false);
  const bills = billsQuery.data;
  const billCount = bills?.charges.length;
  useEffect(() => {
    if (billCount !== undefined) {
      analytics.track("bills_viewed", { bill_count: billCount });
    }
  }, [billCount]);

  const header = (
    <HeaderBar
      title={billsCopy.title}
      onBackPress={() => navigation.goBack()}
    />
  );

  if (bills === undefined) {
    return (
      <Screen contentStyle={styles.content}>
        {header}
        {billsQuery.isError ? (
          <LoadFailedState
            title={billsCopy.errorTitle}
            error={billsQuery.error}
            onRetryPress={() => void billsQuery.refetch()}
            isRetrying={billsQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={billsCopy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonHero height={196} />
              <SkeletonListCard rowCount={5} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  function refresh() {
    setPullRefreshing(true);
    void billsQuery.refetch().finally(() => setPullRefreshing(false));
  }

  return (
    <Screen margin="none" isScrollable={false}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          styles.scrollContent,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {header}
        <StaleDataBanner
          error={billsQuery.error}
          dataUpdatedAt={billsQuery.dataUpdatedAt}
          onRetryPress={() => void billsQuery.refetch()}
        />
        <BillsBody bills={bills ?? NO_BILLS} />
      </ScrollView>
    </Screen>
  );
}

function BillsBody({ bills }: { bills: BillsRecord }) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const canPay = useCan("payments.make");
  const canBuyPower = useCan("power.buy");
  const metersQuery = useMeters({ isEnabled: canBuyPower });
  const hasJoinedWaitlist = useMoneyStateStore(
    (moneyState) => moneyState.hasJoinedWaitlist,
  );
  const joinWaitlist = useMoneyStateStore(
    (moneyState) => moneyState.joinWaitlist,
  );

  const todayKey = todayDayKey(serverNow());
  const hero = billsHeroOf(bills, todayKey);
  const charges = openCharges(bills).sort((first, second) =>
    // Rent first, as on the design; then by due date.
    first.kind === second.kind
      ? first.dueOn.localeCompare(second.dueOn)
      : first.kind === "RENT"
        ? -1
        : second.kind === "RENT"
          ? 1
          : first.dueOn.localeCompare(second.dueOn),
  );
  const meters = metersQuery.data;
  const meter =
    meters?.find((savedMeter) => savedMeter.type === "PREPAID") ?? meters?.[0];
  const hasElectricityRow = canBuyPower || bills.power !== undefined;
  const payableChargeIds = hero.charges
    .filter((charge) => charge.amountKobo !== undefined)
    .map((charge) => charge.id);

  return (
    <>
      {canPay ? (
        <>
          <PendingPaymentBanner />
          <OffAppPaymentBanner />
        </>
      ) : null}

      <HeroCard accessibilityLabel={billsCopy.heroLabel}>
        <View style={styles.hero}>
          {hero.charges.length === 0 ? (
            <AppText variant="section">{billsCopy.nothingDue}</AppText>
          ) : (
            <>
              <AppText variant="bodySmall" tone="secondary">
                {billsCopy.heroEyebrow}
              </AppText>
              {hero.totalKobo !== undefined ? (
                <MoneyText amountKobo={hero.totalKobo} dimension="hero" />
              ) : null}
              <AppText variant="bodySmall" tone="secondary">
                {billsCopy.heroSummary(
                  hero.charges.length,
                  formatDayAndMonth(hero.nextDueOn ?? todayKey),
                )}
              </AppText>
              {canPay && payableChargeIds.length > 0 ? (
                <Button
                  style={styles.heroButton}
                  label={`${billsCopy.payAll} →`}
                  accessibilityLabel={billsCopy.payAll}
                  onPress={() =>
                    navigation.navigate("PayRent", {
                      chargeIds: payableChargeIds,
                    })
                  }
                />
              ) : null}
            </>
          )}
        </View>
      </HeroCard>

      {charges.length > 0 || hasElectricityRow ? (
        <View style={styles.section}>
          <SectionHeading
            title={billsCopy.homeBills}
            rightSlot={
              <AppText variant="bodySmall" tone="secondary">
                {billsCopy.billCount(
                  charges.length + (hasElectricityRow ? 1 : 0),
                )}
              </AppText>
            }
          />
          <ListCard accessibilityLabel={billsCopy.listLabel}>
            {charges.map((charge) => (
              <BillRow
                key={charge.id}
                charge={charge}
                todayKey={todayKey}
                onPress={
                  canPay && charge.amountKobo !== undefined
                    ? () =>
                        navigation.navigate("PayRent", {
                          chargeIds: [charge.id],
                        })
                    : undefined
                }
              />
            ))}
            {hasElectricityRow ? (
              <ElectricityRow
                meter={meter}
                hasNoMeter={meters !== undefined && meters.length === 0}
                kilowattHoursLeft={bills.power?.kwhLeft}
                onPress={
                  canBuyPower
                    ? () =>
                        navigation.navigate(
                          meters !== undefined && meters.length === 0
                            ? "AddMeter"
                            : "Power",
                        )
                    : undefined
                }
              />
            ) : null}
          </ListCard>
          {canPay ? null : (
            <Footnote icon="info">{billsCopy.memberNote}</Footnote>
          )}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeading title={billsCopy.comingSoon} />
        <View style={styles.tiles}>
          {billsCopy.comingSoonTiles.map((tile) => (
            <View
              key={tile.title}
              accessible
              accessibilityLabel={`${tile.title}. ${tile.detail}`}
              style={[
                styles.tile,
                {
                  borderRadius: theme.radii.card,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <AppText variant="bodySmall" weight="semiBold">
                {tile.title}
              </AppText>
              <AppText variant="meta" tone="secondary">
                {tile.detail}
              </AppText>
            </View>
          ))}
        </View>
        <Button
          variant="secondary"
          label={
            hasJoinedWaitlist ? billsCopy.onTheList : billsCopy.joinWaitlist
          }
          disabled={hasJoinedWaitlist}
          onPress={() => {
            // No platform record (gap P-01): the event is the waitlist.
            analytics.track("waitlist_joined");
            joinWaitlist();
          }}
        />
      </View>
    </>
  );
}

interface BillRowProps {
  charge: BillCharge;
  todayKey: string;
  onPress: (() => void) | undefined;
}

function BillRow({ charge, todayKey, onPress }: BillRowProps) {
  const dueLabel = dueLabelOf(charge.dueOn, todayKey);
  const amountText =
    charge.amountKobo === undefined ? "" : formatNaira(charge.amountKobo);
  return (
    <ListRow
      leading={<IconTile icon={billIconName(charge.kind)} />}
      title={charge.label}
      subtitle={
        billProgressOf(charge) ??
        (charge.kind === "RENT"
          ? billsCopy.rentPayee(charge.payee)
          : charge.payee)
      }
      accessibilityLabel={billsCopy.billLabel(
        charge.label,
        amountText,
        dueLabel.text,
      )}
      trailing={
        <View style={styles.trailing}>
          {charge.amountKobo !== undefined ? (
            <MoneyText amountKobo={charge.amountKobo} dimension="small" />
          ) : null}
          <AppText variant="meta" weight="semiBold" tone={DUE_TONES[dueLabel.tone]}>
            {dueLabel.text}
          </AppText>
        </View>
      }
      onPress={onPress}
    />
  );
}

const DUE_TONES: Record<DueTone, "secondary" | "check" | "deny"> = {
  neutral: "secondary",
  check: "check",
  deny: "deny",
};

interface ElectricityRowProps {
  /** The saved meter shown on the row, if one is known. */
  meter: Meter | undefined;
  hasNoMeter: boolean;
  kilowattHoursLeft: number | undefined;
  onPress: (() => void) | undefined;
}

/** "Electricity" / "Prepaid meter ••9910 · 41 kWh left" / "Top up" · "Prepaid". */
function ElectricityRow({
  meter,
  hasNoMeter,
  kilowattHoursLeft,
  onPress,
}: ElectricityRowProps) {
  const isPostpaid = meter?.type === "POSTPAID";
  const maskedMeter =
    meter === undefined ? undefined : maskMeterNumber(meter.meterNumber);
  let subtitle: string | undefined;
  if (maskedMeter === undefined) {
    subtitle = hasNoMeter ? billsCopy.electricityNoMeter : undefined;
  } else if (isPostpaid) {
    subtitle = billsCopy.electricityPostpaid(maskedMeter);
  } else {
    subtitle =
      kilowattHoursLeft === undefined
        ? billsCopy.electricityPrepaid(maskedMeter)
        : billsCopy.electricityPrepaidLeft(
            maskedMeter,
            String(kilowattHoursLeft),
          );
  }
  return (
    <ListRow
      leading={<IconTile icon="bolt" />}
      title={billsCopy.electricity}
      subtitle={subtitle}
      trailing={
        <View style={styles.trailing}>
          {onPress !== undefined ? (
            <AppText variant="bodySmall" weight="semiBold">
              {hasNoMeter ? billsCopy.addMeter : billsCopy.topUp}
            </AppText>
          ) : null}
          {hasNoMeter ? null : (
            <AppText variant="meta" weight="semiBold" tone="allow">
              {isPostpaid ? billsCopy.postpaid : billsCopy.prepaid}
            </AppText>
          )}
        </View>
      }
      onPress={onPress}
    />
  );
}

function IconTile({ icon }: { icon: IconName }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.iconTile,
        {
          borderRadius: theme.radii.field,
          backgroundColor: theme.colors.surfaceAlternate,
        },
      ]}
    >
      <Icon name={icon} size={20} color={theme.colors.textPrimary} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  // The same 16 pt above the header as on the scrolling screens.
  scrollContent: { paddingTop: 16, paddingBottom: 32 },
  hero: { gap: 6 },
  heroButton: { marginTop: 12 },
  section: { gap: 12 },
  trailing: { alignItems: "flex-end", gap: 2 },
  tiles: { flexDirection: "row", gap: 12 },
  tile: {
    flex: 1,
    gap: 4,
    padding: 16,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
