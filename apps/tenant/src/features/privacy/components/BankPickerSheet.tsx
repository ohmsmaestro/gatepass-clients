import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Icon,
  SkeletonBlock,
  SkeletonGroup,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { Bank } from "../api/privacyApi";

interface BankPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  banks: readonly Bank[];
  isLoading: boolean;
  hasLoadFailed: boolean;
  onRetryPress: () => void;
  selectedBankCode: string | undefined;
  onSelect: (bank: Bank) => void;
}

const LIST_HEIGHT = 360;
const SKELETON_ROW_COUNT = 6;

/**
 * "Choose your bank": a search field over the bank list, a skeleton while
 * it loads, a retry when it fails and "No bank matches …" when the search
 * finds nothing. Not designed (G-16); follows the landlord payout picker.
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
      title={copy.privacy.refundAccount.bankSheetTitle}
    >
      <View style={styles.content}>
        <TextField
          label={copy.privacy.refundAccount.bankSearchLabel}
          value={searchText}
          onChangeText={setSearchText}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          trailingSlot={
            <Icon
              name="search"
              size={theme.sizes.iconSmall}
              color={theme.colors.textPlaceholder}
            />
          }
        />
        <View style={styles.list}>
          {isLoading ? (
            <SkeletonGroup
              accessibilityLabel={copy.privacy.refundAccount.banksLoading}
            >
              <View style={styles.skeleton}>
                {Array.from(
                  { length: SKELETON_ROW_COUNT },
                  (_, rowPosition) => rowPosition,
                ).map((rowPosition) => (
                  <SkeletonBlock key={rowPosition} height={44} />
                ))}
              </View>
            </SkeletonGroup>
          ) : hasLoadFailed ? (
            <View style={styles.failure}>
              <Banner
                tone="check"
                announce="alert"
                message={copy.privacy.refundAccount.banksLoadFailed}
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
                  {copy.privacy.refundAccount.bankNoMatch(searchText.trim())}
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
                        variant="body"
                        weight={isSelected ? "bold" : "medium"}
                      >
                        {bank.name}
                      </AppText>
                      {bank.kind === "MICROFINANCE" ? (
                        <AppText variant="meta" tone="secondary">
                          {copy.privacy.refundAccount.bankMicrofinance}
                        </AppText>
                      ) : null}
                    </View>
                    {isSelected ? (
                      <Icon
                        name="check"
                        size={theme.sizes.iconSmall}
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
  failure: { gap: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
});
