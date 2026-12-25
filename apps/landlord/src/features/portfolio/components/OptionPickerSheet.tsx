import {
  AppText,
  BottomSheet,
  Icon,
  SearchField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

interface PickerOption {
  value: string;
  label: string;
  /** Grey second line, e.g. a unit's street. */
  detail?: string;
}

interface OptionPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  options: readonly PickerOption[];
  selectedValue: string | null;
  onSelect: (value: string) => void;
  /** Adds a search box above the list; for long lists such as states. */
  searchLabel?: string;
  /** The line shown when the search finds nothing. */
  noMatchText?: (searchText: string) => string;
}

const ROW_HEIGHT = 54;
const MAXIMUM_LIST_HEIGHT = 360;

/**
 * A scrolling single-choice list in a bottom sheet, with an optional
 * search: the state, area, unit type, DisCo and "Which unit?" pickers of
 * 113 and 116. Not designed (PRD LND-OQ-22). Choosing a row closes it.
 */
export function OptionPickerSheet({
  isOpen,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
  searchLabel,
  noMatchText,
}: OptionPickerSheetProps) {
  const theme = useTheme();
  const [searchText, setSearchText] = useState("");

  const matchingOptions = useMemo(() => {
    const searchWords = searchText.trim().toLowerCase();
    return searchWords.length === 0
      ? options
      : options.filter((option) =>
          option.label.toLowerCase().includes(searchWords),
        );
  }, [options, searchText]);

  function close() {
    setSearchText("");
    onClose();
  }

  return (
    <BottomSheet isOpen={isOpen} onClose={close} title={title}>
      <View style={styles.content}>
        {searchLabel ? (
          <SearchField
            accessibilityLabel={searchLabel}
            placeholder={searchLabel}
            value={searchText}
            onChangeText={setSearchText}
            autoCorrect={false}
            returnKeyType="search"
          />
        ) : null}
        <FlatList
          data={matchingOptions}
          keyExtractor={(option) => option.value}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
          style={{
            height: Math.min(
              MAXIMUM_LIST_HEIGHT,
              Math.max(1, options.length) * ROW_HEIGHT,
            ),
          }}
          ListEmptyComponent={
            <AppText tone="secondary" accessibilityLiveRegion="polite">
              {noMatchText?.(searchText.trim()) ?? ""}
            </AppText>
          }
          renderItem={({ item: option }) => {
            const isSelected = option.value === selectedValue;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  onSelect(option.value);
                  close();
                }}
                style={[styles.row, { borderBottomColor: theme.colors.border }]}
              >
                <View style={styles.rowText}>
                  <AppText
                    variant="bodyLarge"
                    weight={isSelected ? "bold" : "medium"}
                    numberOfLines={1}
                  >
                    {option.label}
                  </AppText>
                  {option.detail ? (
                    <AppText variant="meta" tone="secondary" numberOfLines={1}>
                      {option.detail}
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
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: ROW_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: 2 },
});
