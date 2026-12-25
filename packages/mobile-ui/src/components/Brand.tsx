import { coreColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface LogoTileProps {
  /** `large` = 96 pt splash tile (radius 28); `small` = tile beside the wordmark. */
  dimension?: "large" | "small";
  /** `lime` tile with a dark gate, or `dark` tile with a lime gate. */
  tone?: "lime" | "dark";
}

/** The Gatepass logo: a rounded square with the gate arch. */
export function LogoTile({
  dimension = "small",
  tone = "lime",
}: LogoTileProps) {
  const theme = useTheme();
  const edgeLength =
    dimension === "large" ? theme.sizes.logoTile : theme.sizes.logoTileSmall;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.tile,
        {
          width: edgeLength,
          height: edgeLength,
          borderRadius:
            dimension === "large" ? theme.radii.hero : theme.radii.small,
          backgroundColor:
            tone === "lime" ? coreColors.lime : coreColors.nightGreen,
        },
      ]}
    >
      <Icon
        name="gate"
        size={Math.round(edgeLength * 0.5)}
        color={tone === "lime" ? coreColors.nightGreen : coreColors.lime}
        strokeWidth={2.2}
      />
    </View>
  );
}

interface BrandMarkProps {
  /** The product name; passed in so it comes from the app's copy catalogue. */
  wordmark: string;
  tone?: "lime" | "dark";
}

/** Small logo tile and the wordmark in a row. */
export function BrandMark({ wordmark, tone = "dark" }: BrandMarkProps) {
  return (
    <View accessible accessibilityLabel={wordmark} style={styles.mark}>
      <LogoTile tone={tone} />
      <AppText variant="section" weight="extraBold">
        {wordmark}
      </AppText>
    </View>
  );
}

interface ConcentricRingsProps {
  /** Diameter of the innermost ring. */
  innerDiameter?: number;
  ringCount?: number;
  /** Distance between one ring and the next. */
  ringGap?: number;
}

const DEFAULT_INNER_DIAMETER = 220;
const DEFAULT_RING_GAP = 110;

/**
 * Concentric circle line art behind the splash logo and the result badge.
 * Fills its parent and ignores touches.
 */
export function ConcentricRings({
  innerDiameter = DEFAULT_INNER_DIAMETER,
  ringCount = 4,
  ringGap = DEFAULT_RING_GAP,
}: ConcentricRingsProps) {
  const theme = useTheme();
  const ringPositions = Array.from(
    { length: ringCount },
    (_, ringPosition) => ringPosition,
  );
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.rings]}
    >
      {ringPositions.map((ringPosition) => {
        const diameter = innerDiameter + ringPosition * ringGap;
        return (
          <View
            key={ringPosition}
            style={{
              position: "absolute",
              width: diameter,
              height: diameter,
              borderRadius: diameter / 2,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center" },
  mark: { flexDirection: "row", alignItems: "center", gap: 10 },
  rings: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
});
