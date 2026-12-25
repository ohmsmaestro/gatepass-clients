import type { Schema } from "@gatepass/api-client";
import { formatRent } from "@gatepass/core";
import { AppText, BottomSheet, Icon, useTheme } from "@gatepass/mobile-ui";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

type UnitSummary = Schema<"LandlordUnitSummary">;

/** Second line of a unit in the picker: "Vacant · ₦1,800,000 / year". */
export function inviteUnitSummaryLine(unit: UnitSummary): string {
  return [
    copy.s119.vacant,
    unit.bedrooms === undefined ? null : copy.labels.bedrooms(unit.bedrooms),
    unit.listing
      ? formatRent(unit.listing.rentKobo, unit.listing.rentFrequency, "slash")
      : copy.s119.noTermsYet,
  ]
    .filter((linePart): linePart is string => linePart !== null)
    .join(" · ");
}

interface InviteTenantUnitPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Vacant units the signed-in role may invite to. */
  units: readonly UnitSummary[];
  selectedUnitId: string;
  onSelect: (unit: UnitSummary) => void;
}

const MAXIMUM_LIST_HEIGHT = 420;

/**
 * The unit picker of 119 (not designed): vacant units with their property
 * and default rent. Choosing a row closes the sheet.
 */
export function InviteTenantUnitPickerSheet({
  isOpen,
  onClose,
  units,
  selectedUnitId,
  onSelect,
}: InviteTenantUnitPickerSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s119.unitSheetTitle}
    >
      <ScrollView
        style={styles.list}
        accessibilityRole="radiogroup"
        keyboardShouldPersistTaps="handled"
      >
        {units.map((unit, unitPosition) => {
          const isSelected = unit.unitId === selectedUnitId;
          return (
            <Pressable
              key={unit.unitId}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                onSelect(unit);
                onClose();
              }}
              style={[
                styles.row,
                {
                  minHeight: theme.sizes.touchTarget,
                  borderTopColor: theme.colors.hairline,
                  borderTopWidth: unitPosition > 0 ? 1 : 0,
                },
              ]}
            >
              <View style={styles.text}>
                <AppText weight="semiBold">
                  {unit.propertyName
                    ? copy.s119.unitValue(unit.displayName, unit.propertyName)
                    : unit.displayName}
                </AppText>
                <AppText variant="bodySmall" tone="secondary">
                  {inviteUnitSummaryLine(unit)}
                </AppText>
              </View>
              {isSelected ? (
                <Icon name="check" color={theme.colors.accent} />
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: MAXIMUM_LIST_HEIGHT },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  text: { flex: 1, gap: 2 },
});
