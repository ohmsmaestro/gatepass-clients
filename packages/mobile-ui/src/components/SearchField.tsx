import { useState } from "react";
import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";

interface SearchFieldProps extends Omit<TextInputProps, "style"> {
  /** Read by screen readers; the field shows only its placeholder. */
  accessibilityLabel: string;
}

const FIELD_PADDING = 14;
/** The focus border of a text input: 2 px (TEN-120). */
const FOCUS_BORDER_WIDTH = 2;

/**
 * Search box of a list screen: radius 12, magnifier, placeholder; a 2 px
 * green border while it holds the focus.
 */
export function SearchField({
  accessibilityLabel,
  onFocus,
  onBlur,
  ...textInputProps
}: SearchFieldProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const fieldBorderWidth = isFocused ? FOCUS_BORDER_WIDTH : 1;
  return (
    <View
      style={[
        styles.field,
        {
          minHeight: theme.sizes.touchTarget,
          borderRadius: theme.radii.tile,
          borderColor: isFocused ? theme.colors.accent : theme.colors.border,
          borderWidth: fieldBorderWidth,
          // The wider border takes its room from the padding, so the
          // text does not move when the field is focused.
          paddingHorizontal: FIELD_PADDING + 1 - fieldBorderWidth,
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
        onFocus={(focusEvent) => {
          setIsFocused(true);
          onFocus?.(focusEvent);
        }}
        onBlur={(blurEvent) => {
          setIsFocused(false);
          onBlur?.(blurEvent);
        }}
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
    paddingHorizontal: FIELD_PADDING,
    borderWidth: 1,
  },
  input: { flex: 1, paddingVertical: 0 },
});
