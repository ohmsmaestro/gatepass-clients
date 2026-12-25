import { formatNairaInput } from "@gatepass/core";
import { Text, type TextInputProps } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";
import { TextField } from "./TextField";

interface MoneyFieldProps extends Omit<
  TextInputProps,
  "value" | "onChangeText" | "keyboardType"
> {
  label: string;
  /** Whole naira as shown, with separators: `1,800,000`. */
  value: string;
  onChangeValue: (amountText: string) => void;
  /** Fixed unit after the amount, e.g. `/qtr`. */
  suffix?: string;
  error?: string;
  helperText?: string;
  isRequired?: boolean;
  /** Grey fill and a lock: the amount is set elsewhere and cannot be typed. */
  isLocked?: boolean;
}

const NAIRA_SIGN = "₦";

/**
 * Naira amount: "₦" before the digits, thousands separators while typing,
 * Space Grotesk numerals. Forms take whole naira; parse the text with
 * `parseNairaInput` to get integer kobo.
 */
export function MoneyField({
  label,
  value,
  onChangeValue,
  suffix,
  isLocked = false,
  editable = true,
  ...fieldProps
}: MoneyFieldProps) {
  const theme = useTheme();
  return (
    <TextField
      label={label}
      prefix={NAIRA_SIGN}
      value={value}
      onChangeText={(enteredText) =>
        onChangeValue(formatNairaInput(enteredText))
      }
      keyboardType="number-pad"
      inputMode="numeric"
      autoComplete="off"
      editable={editable && !isLocked}
      style={{
        fontFamily: theme.fonts.numeric.medium,
        fontVariant: ["tabular-nums"],
      }}
      trailingSlot={
        isLocked ? (
          <Icon
            name="lock"
            size={theme.sizes.iconSmall}
            color={theme.colors.textPlaceholder}
          />
        ) : suffix ? (
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontFamily: theme.fonts.interface.medium,
              fontSize: theme.fontSizes.bodySmall,
            }}
          >
            {suffix}
          </Text>
        ) : undefined
      }
      {...fieldProps}
    />
  );
}
