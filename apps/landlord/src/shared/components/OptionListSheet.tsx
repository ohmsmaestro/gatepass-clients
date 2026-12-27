import { AppText, BottomSheet, Icon, useTheme } from "@gatepass/mobile-ui";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

interface OptionListSheetProps<OptionValue extends string> {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  options: readonly { value: OptionValue; label: string }[];
  selectedValue: OptionValue | null;
  onSelect: (value: OptionValue) => void;
  /** Sits under the options, e.g. "Also email me a copy". */
  footer?: ReactNode;
}

/**
 * A short single-choice list in a bottom sheet, e.g. the "How you own these
 * units" options of 104. Choosing a row closes the sheet.
 */
export function OptionListSheet<OptionValue extends string>({
  isOpen,
  onClose,
  title,
  options,
  selectedValue,
  onSelect,
  footer,
}: OptionListSheetProps<OptionValue>) {
  const theme = useTheme();
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title}>
      <View accessibilityRole="radiogroup">
        {options.map((option, optionPosition) => {
          const isSelected = option.value === selectedValue;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              onPress={() => {
                onSelect(option.value);
                onClose();
              }}
              style={[
                styles.row,
                {
                  minHeight: theme.sizes.field,
                  borderTopColor: theme.colors.border,
                  borderTopWidth:
                    optionPosition === 0 ? 0 : StyleSheet.hairlineWidth,
                },
              ]}
            >
              <AppText
                variant="bodyLarge"
                weight={isSelected ? "bold" : "medium"}
                style={styles.label}
              >
                {option.label}
              </AppText>
              {isSelected ? (
                <Icon
                  name="check"
                  size={theme.sizes.icon - 4}
                  color={theme.colors.accent}
                />
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {footer}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { flex: 1 },
});
