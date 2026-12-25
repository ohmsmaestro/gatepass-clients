import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { AppText } from "./AppText";

interface LargeTitleHeaderProps {
  /** 32 pt page title of a tab root, e.g. "Properties". */
  title: string;
  /** Grey line under the title, e.g. "3 properties · 18 units". */
  subtitle?: string;
  /** Right-hand action, usually the "+ Add" pill. */
  rightSlot?: ReactNode;
}

/** Header of a tab root screen: large left title, sub-line, optional pill action. */
export function LargeTitleHeader({
  title,
  subtitle,
  rightSlot,
}: LargeTitleHeaderProps) {
  return (
    <View style={styles.header}>
      <View style={styles.text}>
        <AppText variant="largeTitle">{title}</AppText>
        {subtitle ? (
          <AppText variant="bodySmall" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {rightSlot}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
});
