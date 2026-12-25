import { coreColors, lineColors } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface ToggleRowProps {
  title: string;
  /** Grey line under the title. */
  detail?: string;
  isOn: boolean;
  onChangeOn: (isOn: boolean) => void;
  isDisabled?: boolean;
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
}: ToggleRowProps) {
  const theme = useTheme();
  const knobDiameter = theme.sizes.switchHeight - KNOB_INSET * 2;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityState={{ checked: isOn, disabled: isDisabled }}
      disabled={isDisabled}
      onPress={() => onChangeOn(!isOn)}
      style={[
        styles.row,
        { minHeight: theme.sizes.touchTarget, opacity: isDisabled ? 0.5 : 1 },
      ]}
    >
      <View style={styles.text}>
        <AppText variant="body" weight="semiBold">
          {title}
        </AppText>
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
          }}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  track: { justifyContent: "center", paddingHorizontal: KNOB_INSET },
});
