import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";

interface SearchFieldProps extends Omit<TextInputProps, "style"> {
  /** Read by screen readers; the field shows only its placeholder. */
  accessibilityLabel: string;
}

/** Search box of a list screen: radius 12, magnifier, placeholder. */
export function SearchField({
  accessibilityLabel,
  ...textInputProps
}: SearchFieldProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.field,
        {
          minHeight: theme.sizes.touchTarget,
          borderRadius: theme.radii.tile,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <Icon
        name="search"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        inputMode="search"
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        placeholderTextColor={theme.colors.textPlaceholder}
        style={[
          styles.input,
          {
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.body,
          },
        ]}
        {...textInputProps}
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
  input: { flex: 1, paddingVertical: 0 },
});
