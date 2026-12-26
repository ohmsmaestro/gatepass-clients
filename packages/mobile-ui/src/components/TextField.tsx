import { type ComponentProps, type ReactNode, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";

/** A ref to the native text input of a field (`ref` of `TextInput`). */
export type TextInputRef = ComponentProps<typeof TextInput>["ref"];

interface TextFieldProps extends TextInputProps {
  /**
   * Reaches the text input, so a form can focus the field: with
   * react-hook-form pass `field.ref`, and the first invalid field is
   * focused on submit.
   */
  ref?: TextInputRef;
  label: string;
  error?: string;
  /** Red border without a message under the field (the message is elsewhere). */
  isInvalid?: boolean;
  helperText?: string;
  /** Fixed text before the value, e.g. `+234` or `₦`. */
  prefix?: string;
  trailingSlot?: ReactNode;
  /** Draws the red asterisk of a required field after the label. */
  isRequired?: boolean;
}

/** The focus border of a text input: 2 px (TEN-120). */
const FOCUS_BORDER_WIDTH = 2;
const FIELD_PADDING = 16;

/** Labelled field: 54 pt high, radius 16, green border on focus, red on error. */
export function TextField({
  label,
  error,
  isInvalid = false,
  helperText,
  prefix,
  trailingSlot,
  isRequired = false,
  editable = true,
  onFocus,
  onBlur,
  style,
  ...textInputProps
}: TextFieldProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(error);
  const hasErrorBorder = hasError || isInvalid;

  const borderColor = hasErrorBorder
    ? theme.colors.status.deny.border
    : isFocused
      ? theme.colors.accent
      : theme.colors.border;

  const fieldBorderWidth = isFocused
    ? FOCUS_BORDER_WIDTH
    : hasErrorBorder
      ? 1.5
      : 1;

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
        {isRequired ? (
          <Text style={{ color: theme.colors.status.deny.solid }}> *</Text>
        ) : null}
      </Text>
      <View
        style={[
          styles.inputRow,
          {
            minHeight: theme.sizes.field,
            borderRadius: theme.radii.field,
            borderColor,
            borderWidth: fieldBorderWidth,
            // The wider border takes its room from the padding, so the
            // text does not move when the field is focused.
            paddingHorizontal: FIELD_PADDING + 1 - fieldBorderWidth,
            backgroundColor: editable
              ? theme.colors.surface
              : theme.colors.surfaceAlternate,
          },
        ]}
      >
        {prefix ? (
          <Text
            maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
            style={{
              color: theme.colors.textSecondary,
              fontFamily: theme.fonts.interface.semiBold,
              fontSize: theme.fontSizes.bodyLarge,
            }}
          >
            {prefix}
          </Text>
        ) : null}
        <TextInput
          maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
          accessibilityLabel={label}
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
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.interface.medium,
              fontSize: theme.fontSizes.bodyLarge,
            },
            style,
          ]}
          {...textInputProps}
        />
        {trailingSlot}
      </View>
      {hasError ? (
        <Text
          maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
          accessibilityLiveRegion="polite"
          style={{
            color: theme.colors.status.deny.text,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.label,
          }}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text
          maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.interface.regular,
            fontSize: theme.fontSizes.label,
          }}
        >
          {helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: FIELD_PADDING,
  },
  input: { flex: 1, paddingVertical: 0 },
});
