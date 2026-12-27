import type { Schema } from "@gatepass/api-client";
import { formatDate } from "@gatepass/core";
import {
  AppText,
  BottomSheet,
  EmptyState,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

/** One row of the "More" menu. */
export interface UnitMenuItem {
  key: "remind" | "editUnit" | "history";
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  /** A spinner replaces the chevron while the action runs. */
  isBusy?: boolean;
  /** The row cannot be used now (a write while offline); `detail` says why. */
  isDisabled?: boolean;
}

interface UnitMoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Only the rows the signed-in role may use. */
  items: readonly UnitMenuItem[];
}

/**
 * The "More" menu of 118 (not designed, TICKETS LND-162): "Send a
 * reminder now", "Edit unit details", "Tenancy history".
 */
export function UnitMoreSheet({ isOpen, onClose, items }: UnitMoreSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={copy.s118.more}>
      <View style={styles.sheet}>
        <ListCard>
          {items.map((item) => (
            <ListRow
              key={item.key}
              leading={
                <View
                  style={[
                    styles.tile,
                    {
                      borderRadius: theme.radii.tile,
                      backgroundColor: theme.colors.surfaceAlternate,
                    },
                  ]}
                >
                  <Icon
                    name={item.icon}
                    size={theme.sizes.icon - 4}
                    color={theme.colors.accent}
                  />
                </View>
              }
              title={item.title}
              subtitle={item.detail}
              trailing={
                item.isBusy ? (
                  <ActivityIndicator color={theme.colors.accent} />
                ) : (
                  <Icon
                    name="chevronRight"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.textPlaceholder}
                  />
                )
              }
              onPress={
                item.isBusy || item.isDisabled ? undefined : item.onPress
              }
            />
          ))}
        </ListCard>
      </View>
    </BottomSheet>
  );
}

/**
 * The grey line of a history row: the platform's detail, then "by {name}"
 * when a caretaker did it (`recordedBy`; left out for the landlord, the
 * tenant and Gatepass).
 */
function historySubtitle(
  historyItem: Schema<"LandlordTenancyHistoryItem">,
): string | undefined {
  const subtitleParts = [
    historyItem.detail ?? "",
    historyItem.recordedBy ? copy.s118.historyBy(historyItem.recordedBy) : "",
  ].filter((subtitlePart) => subtitlePart.length > 0);
  return subtitleParts.length > 0 ? subtitleParts.join(" · ") : undefined;
}

interface TenancyHistorySheetProps {
  isOpen: boolean;
  onClose: () => void;
  history: readonly Schema<"LandlordTenancyHistoryItem">[];
}

/**
 * "Tenancy history" (not designed): periods and proposals with their
 * outcomes, newest first, in the platform's words.
 */
export function TenancyHistorySheet({
  isOpen,
  onClose,
  history,
}: TenancyHistorySheetProps) {
  const newestFirst = [...history].sort((firstItem, secondItem) =>
    secondItem.at.localeCompare(firstItem.at),
  );
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s118.tenancyHistory}
    >
      {newestFirst.length === 0 ? (
        <EmptyState variant="inline" title={copy.s118.noTenancyHistory} />
      ) : (
        <ScrollView contentContainerStyle={styles.sheet}>
          <ListCard>
            {newestFirst.map((historyItem) => (
              <ListRow
                key={`${historyItem.at}-${historyItem.type}`}
                title={historyItem.title}
                subtitle={historySubtitle(historyItem)}
                trailing={
                  <AppText variant="meta" tone="secondary">
                    {formatDate(historyItem.at)}
                  </AppText>
                }
              />
            ))}
          </ListCard>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingBottom: 8 },
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
