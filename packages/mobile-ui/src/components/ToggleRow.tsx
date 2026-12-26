import { coreColors, lineColors } from "@gatepass/tokens";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface ToggleRowProps {
  title: string;
  /** Grey line under the title. */
  detail?: string;
  isOn: boolean;
  onChangeOn: (isOn: boolean) => void;
  isDisabled?: boolean;
  /**
   * Always on and not the user's to change: a small lock sits after the
   * title and a tap calls `onLockedPress` (to say why) instead of switching.
   */
  isLocked?: boolean;
  onLockedPress?: () => void;
  /**
   * The change is being saved: a spinner sits in the knob and taps are
   * ignored until the answer arrives.
   */
  isLoading?: boolean;
}

const KNOB_INSET = 3;

/**
 * A title, an optional sub-line and the 48 × 28 switch. The whole row is the
 * touch target. Put it inside a `Card` for the toggle card of the forms.
 */
export function ToggleRow({
  title,
  detail,
  isOn,
  onChangeOn,
  isDisabled = false,
  isLocked = false,
  onLockedPress,
  isLoading = false,
}: ToggleRowProps) {
  const theme = useTheme();
  const knobDiameter = theme.sizes.switchHeight - KNOB_INSET * 2;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{
        checked: isOn,
        disabled: isDisabled || isLocked,
        busy: isLoading,
      }}
      disabled={isDisabled || isLoading}
      onPress={() => (isLocked ? onLockedPress?.() : onChangeOn(!isOn))}
      style={[
        styles.row,
        { minHeight: theme.sizes.touchTarget, opacity: isDisabled ? 0.5 : 1 },
      ]}
    >
      <View style={styles.text}>
        <View style={styles.title}>
          <AppText variant="body" weight="semiBold">
            {title}
          </AppText>
          {isLocked ? (
            <Icon name="lock" size={14} color={theme.colors.textSecondary} />
          ) : null}
        </View>
        {detail ? (
          <AppText variant="meta" tone="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.track,
          {
            width: theme.sizes.switchWidth,
            height: theme.sizes.switchHeight,
            borderRadius: theme.radii.pill,
            backgroundColor: isOn ? theme.colors.accent : lineColors.dashed,
            alignItems: isOn ? "flex-end" : "flex-start",
          },
        ]}
      >
        <View
          style={{
            width: knobDiameter,
            height: knobDiameter,
            borderRadius: theme.radii.pill,
            backgroundColor: coreColors.white,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isLoading ? (
            <ActivityIndicator
              size="small"
              color={theme.colors.accent}
              style={styles.spinner}
            />
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  title: { flexDirection: "row", alignItems: "center", gap: 6 },
  track: { justifyContent: "center", paddingHorizontal: KNOB_INSET },
  spinner: { transform: [{ scale: 0.6 }] },
});
