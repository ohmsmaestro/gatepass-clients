import {
  type TextInputRef,
  Icon,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { Pressable, type TextInputProps } from "react-native";

interface RequiredPasswordFieldProps extends Omit<
  TextInputProps,
  "secureTextEntry"
> {
  label: string;
  error?: string;
  /** `current` for the password in use, `new` when one is being chosen. */
  purpose: "current" | "new";
  showPasswordLabel: string;
  hidePasswordLabel: string;
  /** `field.ref` of the form, so the field is focused when it is invalid. */
  ref?: TextInputRef;
}

/**
 * The password fields of 144, which the design marks required with a red
 * asterisk: the kit's `PasswordField` (masked, eye toggle) cannot draw the
 * asterisk, so this composes the same field from `TextField`.
 */
export function RequiredPasswordField({
  purpose,
  showPasswordLabel,
  hidePasswordLabel,
  ...fieldProps
}: RequiredPasswordFieldProps) {
  const theme = useTheme();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const touchPadding = (theme.sizes.touchTarget - theme.sizes.icon) / 2;

  return (
    <TextField
      isRequired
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
