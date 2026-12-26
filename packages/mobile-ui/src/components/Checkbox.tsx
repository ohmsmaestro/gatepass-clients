import { lineColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";

interface CheckboxProps {
  isChecked: boolean;
  onChangeChecked: (isChecked: boolean) => void;
  /** The words beside the box; they are part of the touch target. */
  children: ReactNode;
  accessibilityLabel: string;
  isDisabled?: boolean;
  hasError?: boolean;
}

/** Consent checkbox: green when ticked, grey when not. */
export function Checkbox({
  isChecked,
  onChangeChecked,
  children,
  accessibilityLabel,
  isDisabled = false,
  hasError = false,
}: CheckboxProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: isChecked, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => onChangeChecked(!isChecked)}
      style={[styles.row, { minHeight: theme.sizes.touchTarget }]}
    >
      <View
        style={[
          styles.box,
          {
            width: theme.sizes.checkbox,
            height: theme.sizes.checkbox,
            borderRadius: theme.radii.small - 2,
            backgroundColor: isChecked ? theme.colors.accent : "transparent",
            borderColor: isChecked
              ? theme.colors.accent
              : hasError
                ? theme.colors.status.deny.border
                : lineColors.dashed,
          },
        ]}
      >
        {isChecked ? (
          <Icon
            name="check"
            size={theme.sizes.iconSmall}
            color={theme.colors.actionText}
            strokeWidth={2.6}
          />
        ) : null}
      </View>
      <View style={styles.label}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  box: { alignItems: "center", justifyContent: "center", borderWidth: 2 },
  label: { flex: 1 },
});
