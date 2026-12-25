import { formatDayAndMonth, formatNaira } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Icon,
  ListCard,
  ListRow,
  MoneyText,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useSavedMoneyRecordsStore } from "../../../state/savedMoneyRecords";
import { receiptPurposeOf } from "../model/receiptView";

interface SavedRecordsListProps {
  /** A household member who may only buy power sees the tokens, not the receipts. */
  areReceiptsShown: boolean;
}

const historyCopy = copy.payments.history;
const ICON_TILE_EDGE = 40;

/**
 * "Your receipts and tokens" (30 · No internet): the receipts that were
 * opened and the tokens that were delivered on this phone, listed when the
 * payment history cannot be loaded. Each opens its saved copy. Nothing
 * when the phone has kept none for this home.
 */
export function SavedRecordsList({ areReceiptsShown }: SavedRecordsListProps) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const savedReceipts = useSavedMoneyRecordsStore((records) => records.receipts);
  const savedTokens = useSavedMoneyRecordsStore(
    (records) => records.powerTokens,
  );
  const receipts = areReceiptsShown
    ? savedReceipts.filter(
        (savedReceipt) => savedReceipt.tenancyId === activeTenancyId,
      )
    : [];
  const tokens = savedTokens.filter(
    (savedToken) => savedToken.tenancyId === activeTenancyId,
  );

  if (receipts.length === 0 && tokens.length === 0) {
    return null;
  }

  const tileStyle = [
    styles.iconTile,
    {
      borderRadius: theme.radii.field,
      backgroundColor: theme.colors.surfaceAlternate,
    },
  ];
  return (
    <View style={styles.section}>
      <AppText variant="label" tone="secondary">
        {historyCopy.savedHeading}
      </AppText>
      <ListCard accessibilityLabel={historyCopy.savedListLabel}>
        {tokens.map(({ purchase }) => (
          <ListRow
            key={purchase.id}
            leading={
              <View style={tileStyle}>
                <Icon name="bolt" size={20} color={theme.colors.textPrimary} />
              </View>
            }
            title={historyCopy.savedToken}
            subtitle={
              purchase.unitsKwh === null
                ? formatDayAndMonth(purchase.deliveredAt ?? purchase.createdAt)
                : historyCopy.savedTokenDetail(
                    formatDayAndMonth(
                      purchase.deliveredAt ?? purchase.createdAt,
                    ),
                    String(purchase.unitsKwh),
                  )
            }
            accessibilityLabel={historyCopy.rowLabel(
              historyCopy.savedToken,
              formatNaira(purchase.amountKobo),
              historyCopy.status.successful,
            )}
            trailing={
              <MoneyText amountKobo={purchase.amountKobo} dimension="small" />
            }
            onPress={() =>
              navigation.navigate("PowerPurchase", { purchaseId: purchase.id })
            }
          />
        ))}
        {receipts.map(({ receipt }) => (
          <ListRow
            key={receipt.reference}
            leading={
              <View style={tileStyle}>
                <Icon
                  name="receipt"
                  size={20}
                  color={theme.colors.textPrimary}
                />
              </View>
            }
            title={receiptPurposeOf(receipt)}
            subtitle={formatDayAndMonth(receipt.paidAt)}
            accessibilityLabel={historyCopy.rowLabel(
              receiptPurposeOf(receipt),
              formatNaira(receipt.amountKobo),
              historyCopy.status.successful,
            )}
            trailing={
              <MoneyText amountKobo={receipt.amountKobo} dimension="small" />
            }
            onPress={() =>
              navigation.navigate("Receipt", { reference: receipt.reference })
            }
          />
        ))}
      </ListCard>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
