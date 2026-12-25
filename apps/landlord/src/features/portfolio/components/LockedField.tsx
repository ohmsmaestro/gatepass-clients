import { Icon, TextField, useTheme } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

interface LockedFieldProps {
  label: string;
  value: string;
  helperText?: string;
}

/** Read-only field with a grey value and a lock: "Estate" on 113, "Property" on 116. */
export function LockedField({ label, value, helperText }: LockedFieldProps) {
  const theme = useTheme();
  return (
    <TextField
      label={label}
      value={value}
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
