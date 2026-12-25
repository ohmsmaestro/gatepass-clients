import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface SectionHeadingProps {
  title: string;
  /**
   * `section` = 18 pt heading of a list section with a right slot ("Needs
   * you" · "3 items"); `form` = 17 pt heading of a form part followed by a
   * hairline rule ("Rent & charges").
   */
  variant?: "section" | "form";
  /** Grey note under a form heading. */
  note?: string;
  /** Count, link or filter at the right of a section heading. */
  rightSlot?: ReactNode;
}

/** Heading that divides a screen into sections. */
export function SectionHeading({
  title,
  variant = "section",
  note,
  rightSlot,
}: SectionHeadingProps) {
  const theme = useTheme();
  if (variant === "form") {
    return (
      <View style={styles.form}>
        <AppText
          variant="headerTitle"
          weight="semiBold"
          accessibilityRole="header"
        >
          {title}
        </AppText>
        <View
          style={[styles.rule, { backgroundColor: theme.colors.hairline }]}
        />
        {note ? (
          <AppText variant="label" weight="regular" tone="secondary">
            {note}
          </AppText>
        ) : null}
      </View>
    );
  }
  return (
    <View style={styles.section}>
      <AppText variant="section" style={styles.sectionTitle}>
        {title}
      </AppText>
      {rightSlot}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, paddingTop: 8 },
  rule: { height: 1 },
  section: { flexDirection: "row", alignItems: "center", gap: 12 },
  sectionTitle: { flex: 1 },
});
