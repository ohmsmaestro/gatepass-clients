import { useState } from "react";
import type { TextInputProps } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";
import { TextField, type TextInputRef } from "./TextField";

interface PasswordFieldProps extends Omit<TextInputProps, "secureTextEntry"> {
  /**
   * Reaches the text input, so a form can focus the field: with
   * react-hook-form pass `field.ref`, and the first invalid field is
   * focused on submit.
   */
  ref?: TextInputRef;
  label: string;
  error?: string;
  /** Red border without a message under the field. */
  isInvalid?: boolean;
  helperText?: string;
  /** `current` for sign-in, `new` when a password is being created. */
  purpose?: "current" | "new";
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
}

/** Password field with the eye toggle the design labels "Show password". */
export function PasswordField({
  purpose = "current",
  showPasswordLabel = "Show password",
  hidePasswordLabel = "Hide password",
  ...fieldProps
}: PasswordFieldProps) {
  const theme = useTheme();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const touchPadding = (theme.sizes.touchTarget - theme.sizes.icon) / 2;

  return (
    <TextField
      secureTextEntry={!isPasswordVisible}
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete={purpose === "new" ? "new-password" : "current-password"}
      textContentType={purpose === "new" ? "newPassword" : "password"}
      trailingSlot={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isPasswordVisible ? hidePasswordLabel : showPasswordLabel
          }
          hitSlop={touchPadding}
          onPress={() => setIsPasswordVisible((isVisible) => !isVisible)}
        >
          <Icon
            name={isPasswordVisible ? "eyeOff" : "eye"}
            color={theme.colors.textSecondary}
          />
        </Pressable>
      }
      {...fieldProps}
    />
  );
}
