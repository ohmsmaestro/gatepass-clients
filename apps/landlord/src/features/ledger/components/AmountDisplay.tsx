import { formatNairaInput } from "@gatepass/core";
import { AppText, Banner, useTheme } from "@gatepass/mobile-ui";
import { type ComponentRef, useRef } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

interface AmountDisplayProps {
  /** "Amount received". */
  label: string;
  /** Whole naira as shown, with separators: `900,000`. */
  value: string;
  onChangeValue: (amountText: string) => void;
  onBlur?: () => void;
  error?: string;
  isDisabled?: boolean;
}

const NAIRA_SIGN = "₦";

/**
 * The large centred amount of 130: "₦900,000" in Space Grotesk, edited in
 * place with the numeric keypad. Separators are added while typing.
 */
export function AmountDisplay({
  label,
  value,
  onChangeValue,
  onBlur,
  error,
  isDisabled = false,
}: AmountDisplayProps) {
  const theme = useTheme();
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const amountStyle = {
    color: theme.colors.textPrimary,
    fontFamily: theme.fonts.numeric.bold,
    fontSize: theme.fontSizes.heroAmount + 6,
    fontVariant: ["tabular-nums" as const],
  };
  return (
    <View style={styles.block}>
      <AppText variant="label" weight="semiBold" tone="secondary">
        {label}
      </AppText>
      <Pressable
        accessible={false}
        onPress={() => amountInput.current?.focus()}
        style={[
          styles.amount,
          {
            borderBottomColor: error
              ? theme.colors.status.deny.border
              : theme.colors.border,
            opacity: isDisabled ? 0.5 : 1,
          },
        ]}
      >
        <Text style={amountStyle}>{NAIRA_SIGN}</Text>
        <TextInput
          ref={amountInput}
          accessibilityLabel={label}
          value={value}
          onChangeText={(enteredText) =>
            onChangeValue(formatNairaInput(enteredText))
          }
          onBlur={onBlur}
          editable={!isDisabled}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={15}
          placeholder="0"
          placeholderTextColor={theme.colors.textPlaceholder}
          selectionColor={theme.colors.accent}
          style={[amountStyle, styles.input]}
        />
      </Pressable>
      {error ? (
        <Banner tone="deny" variant="row" announce="alert" message={error} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { alignItems: "center", gap: 6 },
  amount: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 60,
    paddingHorizontal: 12,
    borderBottomWidth: 1.5,
  },
  input: { minWidth: 28, padding: 0, textAlign: "left" },
});
