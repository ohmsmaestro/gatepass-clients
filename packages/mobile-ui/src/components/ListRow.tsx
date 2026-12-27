import { Children, type ReactNode, isValidElement } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText, type AppTextTone } from "./AppText";
import { Card } from "./Card";

interface ListCardProps {
  children: ReactNode;
  /** Names the list for screen readers. */
  accessibilityLabel?: string;
}

/** White list card: radius 20, rows split by hairlines. */
export function ListCard({ children, accessibilityLabel }: ListCardProps) {
  const theme = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Card isPadded={false} style={styles.card}>
      <View accessibilityLabel={accessibilityLabel}>
        {rows.map((row, rowPosition) => (
          <View
            key={row.key ?? rowPosition}
            style={
              rowPosition > 0
                ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
                : null
            }
          >
            {row}
          </View>
        ))}
      </View>
    </Card>
  );
}

interface ListRowProps {
  /** 40 pt tile or avatar at the left. */
  leading?: ReactNode;
  title: string;
  titleTone?: AppTextTone;
  /** Lines the title may take before it is cut with "…" (one by default). */
  titleNumberOfLines?: number;
  /** 12 pt grey line under the title. */
  subtitle?: string;
  /** Right-aligned status text, amount, chip, chevron or switch. */
  trailing?: ReactNode;
  /** Full-width content under the row: a 4 pt progress bar or action buttons. */
  footer?: ReactNode;
  onPress?: () => void;
  /** Read instead of the title and sub-line when the row is a button. */
  accessibilityLabel?: string;
}

/** One row of a list card: leading tile, title, sub-line, right slot, optional footer. */
export function ListRow({
  leading,
  title,
  titleTone = "primary",
  titleNumberOfLines = 1,
  subtitle,
  trailing,
  footer,
  onPress,
  accessibilityLabel,
}: ListRowProps) {
  const theme = useTheme();
  const rowContent = (
    <>
      <View style={styles.line}>
        {leading}
        <View style={styles.text}>
          <AppText
            variant="body"
            weight="semiBold"
            tone={titleTone}
            numberOfLines={titleNumberOfLines}
          >
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="meta" tone="secondary" numberOfLines={2}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
        {trailing ? <View style={styles.trailing}>{trailing}</View> : null}
      </View>
      {footer}
    </>
  );
  const rowStyle = [
    styles.row,
    {
      paddingHorizontal: theme.spacing.cardPadding,
      minHeight: theme.sizes.touchTarget,
    },
  ];
  if (!onPress) {
    return <View style={rowStyle}>{rowContent}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? (subtitle ? `${title}, ${subtitle}` : title)
      }
      onPress={onPress}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.7 : 1 }]}
    >
      {rowContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  row: { paddingVertical: 12, gap: 10, justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  trailing: { alignItems: "flex-end", gap: 2 },
});
