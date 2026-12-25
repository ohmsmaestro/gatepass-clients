import { AppText, Icon, ToggleRow, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";

interface PreferenceRowProps {
  title: string;
  /** Grey line under the title. */
  detail?: string;
  /**
   * `switch` saves at once; `locked` is an alert the platform keeps on (a
   * lock, no switch); `link` leads elsewhere (a chevron, no switch).
   */
  control:
    | {
        kind: "switch";
        isOn: boolean;
        onChangeOn: (isOn: boolean) => void;
        isDisabled?: boolean;
      }
    | { kind: "locked"; accessibilityHint: string }
    | { kind: "link"; onPress: () => void };
}

/** One row of the notification settings cards (143). */
export function PreferenceRow({ title, detail, control }: PreferenceRowProps) {
  const theme = useTheme();
  const rowStyle = [
    styles.row,
    {
      paddingHorizontal: theme.spacing.cardPadding,
      minHeight: theme.sizes.touchTarget,
    },
  ];
  if (control.kind === "switch") {
    return (
      <View style={rowStyle}>
        <ToggleRow
          title={title}
          detail={detail}
          isOn={control.isOn}
          onChangeOn={control.onChangeOn}
          isDisabled={control.isDisabled}
        />
      </View>
    );
  }
  const rowText = (
    <View style={styles.text}>
      <AppText variant="body" weight="semiBold">
        {title}
      </AppText>
      {detail ? (
        <AppText
          variant="meta"
          tone={control.kind === "link" ? "action" : "secondary"}
        >
          {detail}
        </AppText>
      ) : null}
    </View>
  );
  if (control.kind === "link") {
    return (
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={detail ? `${title}. ${detail}` : title}
        onPress={control.onPress}
        style={({ pressed }) => [
          rowStyle,
          styles.line,
          { opacity: pressed ? 0.7 : 1 },
        ]}
      >
        {rowText}
        <Icon
          name="chevronRight"
          size={theme.sizes.iconSmall}
          color={theme.colors.textPlaceholder}
        />
      </Pressable>
    );
  }
  return (
    <View
      accessible
      accessibilityLabel={[title, detail, control.accessibilityHint]
        .filter(Boolean)
        .join(". ")}
      style={[rowStyle, styles.line]}
    >
      {rowText}
      <Icon
        name="lock"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 6, justifyContent: "center" },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
});
