import { formatNationalPhoneInput } from "@gatepass/core";
import type { TextInputProps } from "react-native";
import { TextField, type TextInputRef } from "./TextField";

interface PhoneFieldProps extends Omit<
  TextInputProps,
  "value" | "onChangeText" | "keyboardType"
> {
  /**
   * Reaches the text input, so a form can focus the field: with
   * react-hook-form pass `field.ref`, and the first invalid field is
   * focused on submit.
   */
  ref?: TextInputRef;
  label: string;
  /** National number as shown: `803 412 7781`. */
  value: string;
  onChangeValue: (nationalNumber: string) => void;
  error?: string;
  helperText?: string;
  /** Draws the red asterisk of a required field after the label. */
  isRequired?: boolean;
  /** Draws the flag chip of the sign-up step instead of the bare prefix. */
  hasCountryChip?: boolean;
}

const NIGERIA_PREFIX = "+234";
const NIGERIA_FLAG = "🇳🇬";
/** 10 digits and the two spaces of the 3-3-4 grouping. */
const GROUPED_NUMBER_LENGTH = 12;

/**
 * Nigerian mobile number under a fixed +234: digits are grouped 3-3-4 as
 * they are typed and a leading zero is dropped. There is no country picker.
 */
export function PhoneField({
  label,
  value,
  onChangeValue,
  hasCountryChip = false,
  ...fieldProps
}: PhoneFieldProps) {
  return (
    <TextField
      label={label}
      prefix={
        hasCountryChip ? `${NIGERIA_FLAG} ${NIGERIA_PREFIX}` : NIGERIA_PREFIX
      }
      value={value}
      onChangeText={(enteredText) =>
        onChangeValue(formatNationalPhoneInput(enteredText))
      }
      keyboardType="phone-pad"
      inputMode="tel"
      autoComplete="tel-national"
      textContentType="telephoneNumber"
      // One extra character so a pasted number with a leading zero fits.
      maxLength={GROUPED_NUMBER_LENGTH + 1}
      {...fieldProps}
    />
  );
}
