import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

export type CodeFieldTone = "neutral" | "valid" | "error";

interface CodeFieldProps {
  label: string;
  value: string;
  /** Receives what was typed; the owner formats it (`PLM-G1-7QK`, `CHK-4821`). */
  onChangeText: (enteredText: string) => void;
  /** Longest formatted value, dashes included. */
  maximumLength: number;
  tone?: CodeFieldTone;
  /** One line under the field: progress, or what is wrong with the code. */
  message?: string;
  isEditable?: boolean;
  shouldFocusOnMount?: boolean;
}

/** As drawn on 67: 26 px semi-bold, letter-spaced. */
const CODE_FONT_SIZE = 26;
const CODE_LETTER_SPACING = 3;

/**
 * The large code input of 67 · Set up gate phone: 64 px high, capitals,
 * a green border while focused or once the code is found.
 */
export function CodeField({
  label,
  value,
  onChangeText,
  maximumLength,
  tone = "neutral",
  message,
  isEditable = true,
  shouldFocusOnMount = false,
}: CodeFieldProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const borderColor =
    tone === "error"
      ? guardDarkColors.danger.foregroundSoft
      : tone === "valid" || isFocused
        ? guardDarkColors.brand.green
        : guardDarkColors.border.strong;

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" tone="secondary">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        editable={isEditable}
        autoFocus={shouldFocusOnMount}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        keyboardType="visible-password"
        maxLength={maximumLength}
        maxFontSizeMultiplier={guardDarkSizes.maximumFontSizeMultiplier}
        selectionColor={guardDarkColors.brand.green}
        style={[
          styles.input,
          {
            height: guardDarkSizes.field,
            borderRadius: theme.radii.field,
            borderColor,
            backgroundColor: guardDarkColors.background.card,
            color: guardDarkColors.text.primary,
            fontFamily: theme.fonts.numeric.semiBold,
            fontVariant: ["tabular-nums"],
          },
        ]}
      />
      {message ? (
        <AppText
          variant="label"
          weight="medium"
          tone={tone === "error" ? "deny" : "secondary"}
          accessibilityLiveRegion="polite"
        >
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 0,
    fontSize: CODE_FONT_SIZE,
    letterSpacing: CODE_LETTER_SPACING,
  },
});
