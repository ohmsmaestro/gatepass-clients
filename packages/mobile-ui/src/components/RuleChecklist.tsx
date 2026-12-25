import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

export type RuleState = "met" | "pending" | "failed";

export interface RuleChecklistItem {
  key: string;
  label: string;
  state: RuleState;
}

interface RuleChecklistProps {
  items: readonly RuleChecklistItem[];
  /** Words appended for screen readers, since the tick is only visual. */
  stateLabels?: Record<RuleState, string>;
}

const DEFAULT_STATE_LABELS: Record<RuleState, string> = {
  met: "met",
  pending: "not yet checked",
  failed: "not met",
};

/** Password rules: green tick when met, grey clock while pending, red when failed. */
export function RuleChecklist({
  items,
  stateLabels = DEFAULT_STATE_LABELS,
}: RuleChecklistProps) {
  const theme = useTheme();
  return (
    <View style={styles.list}>
      {items.map((item) => {
        const color =
          item.state === "met"
            ? theme.colors.status.allow.solid
            : item.state === "failed"
              ? theme.colors.status.deny.solid
              : theme.colors.textPlaceholder;
        return (
          <View
            key={item.key}
            accessible
            accessibilityLabel={`${item.label}, ${stateLabels[item.state]}`}
            style={styles.row}
          >
            <Icon
              name={
                item.state === "met"
                  ? "check"
                  : item.state === "failed"
                    ? "close"
                    : "clock"
              }
              size={theme.sizes.iconSmall}
              color={color}
              strokeWidth={2.4}
            />
            <AppText
              variant="label"
              weight="medium"
              style={[
                styles.label,
                {
                  color:
                    item.state === "pending"
                      ? theme.colors.textSecondary
                      : color,
                },
              ]}
            >
              {item.label}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { flex: 1 },
});
