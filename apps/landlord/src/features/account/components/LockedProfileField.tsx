import { Icon, TextField, useTheme } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

interface LockedProfileFieldProps {
  label: string;
  value: string;
  /** Fixed text before the value: "+234" of the phone number. */
  prefix?: string;
  helperText?: string;
}

/**
 * Read-only field of 140 with a grey value and a lock: the name from the
 * identity check and the phone number. The same pattern as the locked
 * fields of 113 and 116.
 */
export function LockedProfileField({
  label,
  value,
  prefix,
  helperText,
}: LockedProfileFieldProps) {
  const theme = useTheme();
  return (
    <TextField
      label={label}
      value={value}
      prefix={prefix}
      editable={false}
      accessibilityHint={copy.common.lockedField}
      helperText={helperText}
      style={{ color: theme.colors.textSecondary }}
      trailingSlot={
        <Icon
          name="lock"
          size={theme.sizes.iconSmall}
          color={theme.colors.textPlaceholder}
        />
      }
    />
  );
}
