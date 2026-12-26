import { ONE_TIME_CODE_LENGTH } from "@gatepass/core";
import { type ComponentRef, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface OtpInputProps {
  value: string;
  onChangeValue: (code: string) => void;
  /** Called once when the last digit is entered. */
  onComplete?: (code: string) => void;
  length?: number;
  error?: string;
  isDisabled?: boolean;
  autoFocus?: boolean;
  /** Read for the whole group: "6-digit code". */
  groupLabel?: string;
  /** Read for each box: "Digit 3 of 6". */
  digitLabel?: (digitNumber: number, length: number) => string;
}

function defaultDigitLabel(digitNumber: number, length: number): string {
  return `Digit ${digitNumber} of ${length}`;
}

/**
 * Six boxes over one hidden input, so SMS autofill and paste work.
 * Digits are drawn in Space Grotesk.
 */
export function OtpInput({
  value,
  onChangeValue,
  onComplete,
  length = ONE_TIME_CODE_LENGTH,
  error,
  isDisabled = false,
  autoFocus = false,
  groupLabel,
  digitLabel = defaultDigitLabel,
}: OtpInputProps) {
  const theme = useTheme();
  const hiddenInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [isFocused, setIsFocused] = useState(false);
  const hasError = Boolean(error);

  function handleChangeText(enteredText: string) {
    const digitsOnly = enteredText.replace(/\D/g, "").slice(0, length);
    onChangeValue(digitsOnly);
    if (digitsOnly.length === length) {
      onComplete?.(digitsOnly);
    }
  }

  const boxPositions = Array.from({ length }, (_, boxPosition) => boxPosition);

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessible={false}
        accessibilityLabel={groupLabel ?? `${length}-digit code`}
        disabled={isDisabled}
        onPress={() => hiddenInput.current?.focus()}
        style={styles.boxRow}
      >
        {boxPositions.map((boxPosition) => {
          const isActiveBox =
            isFocused && boxPosition === Math.min(value.length, length - 1);
          return (
            <View
              key={boxPosition}
              accessible
              accessibilityLabel={digitLabel(boxPosition + 1, length)}
              accessibilityValue={{ text: value[boxPosition] ?? "" }}
              style={[
                styles.box,
                {
                  height: theme.sizes.otpBox,
                  borderRadius: theme.radii.field,
                  backgroundColor: theme.colors.surface,
                  borderColor: hasError
                    ? theme.colors.status.deny.border
                    : isActiveBox
                      ? theme.colors.accent
                      : theme.colors.border,
                  borderWidth: isActiveBox ? 2 : hasError ? 1.5 : 1,
                  opacity: isDisabled ? 0.5 : 1,
                },
              ]}
            >
              <Text
                importantForAccessibility="no"
                style={{
                  color: theme.colors.textPrimary,
                  fontFamily: theme.fonts.numeric.semiBold,
                  fontSize: theme.fontSizes.heading,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {value[boxPosition] ?? ""}
              </Text>
            </View>
          );
        })}
      </Pressable>
      <TextInput
        ref={hiddenInput}
        value={value}
        onChangeText={handleChangeText}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        editable={!isDisabled}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={length}
        caretHidden
        style={styles.hiddenInput}
      />
      {hasError ? (
        <Text
          accessibilityLiveRegion="assertive"
          style={{
            color: theme.colors.status.deny.text,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.label,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
  boxRow: { flexDirection: "row", gap: 8 },
  box: { flex: 1, alignItems: "center", justifyContent: "center" },
  hiddenInput: { position: "absolute", width: 1, height: 1, opacity: 0 },
});
