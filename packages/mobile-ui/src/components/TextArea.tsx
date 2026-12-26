import { useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import type { TextInputRef } from "./TextField";

interface TextAreaProps extends Omit<TextInputProps, "multiline"> {
  /**
   * Reaches the text input, so a form can focus the field: with
   * react-hook-form pass `field.ref`, and the first invalid field is
   * focused on submit.
   */
  ref?: TextInputRef;
  label: string;
  value: string;
  /** Hard limit; the counter under the field reads "62/300". */
  maximumLength: number;
  error?: string;
  helperText?: string;
}

const MINIMUM_HEIGHT = 96;

/** Three-row text area with a character counter. */
export function TextArea({
  label,
  value,
  maximumLength,
  error,
  helperText,
  editable = true,
  onFocus,
  onBlur,
  style,
  ...textInputProps
}: TextAreaProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(error);
  const counterText = `${value.length}/${maximumLength}`;
  return (
    <View style={styles.field}>
      <Text
        maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
        style={{
          color: theme.colors.textLabel,
          fontFamily: theme.fonts.interface.semiBold,
          fontSize: theme.fontSizes.label,
        }}
      >
        {label}
      </Text>
      <TextInput
        maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
        accessibilityLabel={label}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        maxLength={maximumLength}
        value={value}
        editable={editable}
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
            borderRadius: theme.radii.field,
            borderColor: hasError
              ? theme.colors.status.deny.border
              : isFocused
                ? theme.colors.accent
                : theme.colors.border,
            borderWidth: isFocused ? 2 : hasError ? 1.5 : 1,
            backgroundColor: editable
              ? theme.colors.surface
              : theme.colors.surfaceAlternate,
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.bodyLarge,
          },
          style,
        ]}
        {...textInputProps}
      />
      <View style={styles.footer}>
        <Text
          maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
          accessibilityLiveRegion={hasError ? "polite" : "none"}
          style={[
            styles.message,
            {
              color: hasError
                ? theme.colors.status.deny.text
                : theme.colors.textSecondary,
              fontFamily: hasError
                ? theme.fonts.interface.medium
                : theme.fonts.interface.regular,
              fontSize: theme.fontSizes.label,
            },
          ]}
        >
          {error ?? helperText ?? ""}
        </Text>
        <Text
          maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
          accessibilityLabel={counterText}
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.numeric.medium,
            fontSize: theme.fontSizes.meta,
            fontVariant: ["tabular-nums"],
          }}
        >
          {counterText}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  input: {
    minHeight: MINIMUM_HEIGHT,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  footer: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  message: { flex: 1 },
});
