import {
  AppText,
  Banner,
  BottomSheet,
  Icon,
  SearchField,
  SkeletonBlock,
  SkeletonGroup,
  useTheme,
} from "@gatepass/mobile-ui";
import { useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { UssdBank } from "../api/paymentsApi";

interface UssdBankPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  banks: readonly UssdBank[];
  isLoading: boolean;
  /** The bank chosen last time, ticked in the list. */
  selectedBankCode: string | undefined;
  onSelect: (bank: UssdBank) => void;
}

const LIST_HEIGHT = 340;
const SKELETON_ROW_COUNT = 6;

/**
 * Not designed (TEN-170): "Which bank will you pay from?" before a USSD
 * payment, because the dial code belongs to the payer's bank. A search
 * box over the banks that support USSD; the last choice is ticked.
 */
export function UssdBankPickerSheet({
  isOpen,
  onClose,
  banks,
  isLoading,
  selectedBankCode,
  onSelect,
}: UssdBankPickerSheetProps) {
  const theme = useTheme();
  const [searchText, setSearchText] = useState("");
  const sheetCopy = copy.payments.checkout;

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
    <BottomSheet isOpen={isOpen} onClose={close} title={sheetCopy.bankSheetTitle}>
      <View style={styles.content}>
        <AppText variant="bodySmall" tone="secondary">
          {sheetCopy.bankSheetBody}
        </AppText>
        {isLoading ? (
          <SkeletonGroup accessibilityLabel={sheetCopy.loadingLabel}>
            <View style={styles.skeleton}>
              {Array.from({ length: SKELETON_ROW_COUNT }, (_, rowPosition) => (
                <SkeletonBlock key={rowPosition} height={20} width="70%" />
              ))}
            </View>
          </SkeletonGroup>
        ) : banks.length === 0 ? (
          <Banner tone="check" message={sheetCopy.noBanks} />
        ) : (
          <>
            <SearchField
              accessibilityLabel={sheetCopy.bankSearchPlaceholder}
              placeholder={sheetCopy.bankSearchPlaceholder}
              value={searchText}
              onChangeText={setSearchText}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            <FlatList
              accessibilityLabel={sheetCopy.bankListLabel}
              style={styles.list}
              data={matchingBanks}
              keyExtractor={(bank) => bank.code}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <AppText variant="bodySmall" tone="secondary">
                  {sheetCopy.noBankMatch}
                </AppText>
              }
              renderItem={({ item: bank }) => {
                const isSelected = bank.code === selectedBankCode;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => {
                      setSearchText("");
                      onSelect(bank);
                    }}
                    style={[
                      styles.row,
                      {
                        minHeight: theme.sizes.touchTarget,
                        borderBottomColor: theme.colors.hairline,
                      },
                    ]}
                  >
                    <AppText
                      weight={isSelected ? "semiBold" : "regular"}
                      style={styles.bankName}
                    >
                      {bank.name}
                    </AppText>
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
          </>
        )}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  skeleton: { gap: 18, paddingVertical: 8 },
  list: { height: LIST_HEIGHT },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: 1,
  },
  bankName: { flex: 1 },
});
