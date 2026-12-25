import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface FootnoteProps {
  icon?: IconName;
  /** Plain words, or words with a nested link. */
  children: ReactNode;
}

/** 12 pt grey note with a small icon, under a card or at the end of a screen. */
export function Footnote({ icon, children }: FootnoteProps) {
  const theme = useTheme();
  return (
    <View style={styles.footnote}>
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={14} color={theme.colors.textSecondary} />
        </View>
      ) : null}
      <AppText
        variant="meta"
        weight="regular"
        tone="secondary"
        style={styles.text}
      >
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  footnote: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  icon: { paddingTop: 2 },
  text: { flex: 1 },
});
