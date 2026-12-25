import type { Schema } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Icon,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { lineColors } from "@gatepass/tokens";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

type Bank = Schema<"LandlordBank">;

interface BankPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  banks: readonly Bank[];
  isLoading: boolean;
  hasLoadFailed: boolean;
  onRetryPress: () => void;
  selectedBankCode: string;
  onSelect: (bank: Bank) => void;
}

const LIST_HEIGHT = 360;
const SKELETON_ROW_COUNT = 6;

/**
 * "Choose your bank": a search field over the bank list, with a skeleton
 * while it loads, a retry when it fails and "No bank matches …" when the
 * search finds nothing. Not designed (TICKETS LND-141).
 */
export function BankPickerSheet({
  isOpen,
  onClose,
  banks,
  isLoading,
  hasLoadFailed,
  onRetryPress,
  selectedBankCode,
  onSelect,
}: BankPickerSheetProps) {
  const theme = useTheme();
  const [searchText, setSearchText] = useState("");

  const matchingBanks = useMemo(() => {
    const searchWords = searchText.trim().toLowerCase();
    return searchWords.length === 0
      ? banks
      : banks.filter((bank) => bank.name.toLowerCase().includes(searchWords));
  }, [banks, searchText]);

  function close() {
    setSearchText("");
    onClose();
  }

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={copy.s109.bankSheetTitle}
    >
      <View style={styles.content}>
        <TextField
          label={copy.s109.bankSearchLabel}
          value={searchText}
          onChangeText={setSearchText}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          trailingSlot={
            <Icon
              name="search"
              size={theme.sizes.icon - 4}
              color={theme.colors.textPlaceholder}
            />
          }
        />
        <View style={styles.list}>
          {isLoading ? (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={copy.s109.banksLoading}
              style={styles.skeleton}
            >
              {Array.from(
                { length: SKELETON_ROW_COUNT },
                (_, rowPosition) => rowPosition,
              ).map((rowPosition) => (
                <View
                  key={rowPosition}
                  style={[
                    styles.skeletonRow,
                    {
                      backgroundColor: lineColors.hairline,
                      borderRadius: theme.radii.field,
                    },
                  ]}
                />
              ))}
            </View>
          ) : hasLoadFailed ? (
            <View style={styles.failure}>
              <Banner
                tone="check"
                announce="alert"
                message={copy.s109.banksLoadFailed}
              />
              <Button
                label={copy.common.tryAgain}
                variant="secondary"
                dimension="medium"
                onPress={onRetryPress}
              />
            </View>
          ) : (
            <FlatList
              data={matchingBanks}
              keyExtractor={(bank) => bank.code}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <AppText tone="secondary" accessibilityLiveRegion="polite">
                  {copy.s109.bankNoMatch(searchText.trim())}
                </AppText>
              }
              renderItem={({ item: bank }) => {
                const isSelected = bank.code === selectedBankCode;
                return (
                  <Pressable
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      onSelect(bank);
                      close();
                    }}
                    style={[
                      styles.row,
                      {
                        minHeight: theme.sizes.field,
                        borderBottomColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={styles.rowText}>
                      <AppText
                        variant="bodyLarge"
                        weight={isSelected ? "bold" : "medium"}
                      >
                        {bank.name}
                      </AppText>
                      {bank.kind === "MICROFINANCE" ? (
                        <AppText variant="meta" tone="secondary">
                          {copy.s109.bankMicrofinance}
                        </AppText>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <Icon
                        name="check"
                        size={theme.sizes.icon - 4}
                        color={theme.colors.accent}
                      />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          )}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  list: { height: LIST_HEIGHT },
  skeleton: { gap: 10 },
  skeletonRow: { height: 44 },
  failure: { gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
});
