import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "./AppText";

interface StickyActionBarProps {
  /** The 52 pt primary button. */
  primary: ReactNode;
  /**
   * A second button: under the primary one when `layout` is `stacked`
   * (tenant 13), to its left when `sideBySide` (tenant 32).
   */
  secondary?: ReactNode;
  layout?: "stacked" | "sideBySide";
  /** Grey line above the buttons: the fee note of tenant 35. */
  caption?: string;
}

/**
 * The content of a screen's fixed bottom bar. Pass it to `Screen` as
 * `footer`, which draws the top border, the side margins and keeps the
 * bar above the keyboard.
 *
 * ```tsx
 * <Screen footer={<StickyActionBar primary={<Button label="Continue" />} />}>
 * ```
 */
export function StickyActionBar({
  primary,
  secondary,
  layout = "stacked",
  caption,
}: StickyActionBarProps) {
  return (
    <View style={styles.bar}>
      {caption ? (
        <AppText variant="meta" tone="secondary" align="center">
          {caption}
        </AppText>
      ) : null}
      {secondary && layout === "sideBySide" ? (
        <View style={styles.sideBySide}>
          <View style={styles.sideBySideButton}>{secondary}</View>
          <View style={styles.sideBySideButton}>{primary}</View>
        </View>
      ) : (
        <>
          {primary}
          {secondary}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { gap: 10 },
  sideBySide: { flexDirection: "row", gap: 10 },
  sideBySideButton: { flex: 1 },
});
