import { useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { StyleSheet, TextInput, View } from "react-native";
import { GuardIcon } from "./GuardIcon";

interface SearchFieldProps {
  value: string;
  onChangeText: (searchText: string) => void;
  /** "Search 14 guards by name"; also read by screen readers. */
  placeholder: string;
}

/** Magnifier and placeholder in a dark field (70). */
export function SearchField({
  value,
  onChangeText,
  placeholder,
}: SearchFieldProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.field,
        {
          minHeight: guardDarkSizes.minimumHit,
          borderRadius: theme.radii.button,
          borderColor: guardDarkColors.border.subtle,
          backgroundColor: guardDarkColors.background.card,
        },
      ]}
    >
      <GuardIcon
        name="search"
        size={theme.sizes.iconSmall}
        color={guardDarkColors.text.tertiary}
      />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={guardDarkColors.text.tertiary}
        autoCapitalize="words"
        autoCorrect={false}
        returnKeyType="search"
        maxFontSizeMultiplier={guardDarkSizes.maximumFontSizeMultiplier}
        selectionColor={guardDarkColors.brand.green}
        style={[
          styles.input,
          {
            color: guardDarkColors.text.primary,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.body,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  input: { flex: 1, paddingVertical: 10 },
});
