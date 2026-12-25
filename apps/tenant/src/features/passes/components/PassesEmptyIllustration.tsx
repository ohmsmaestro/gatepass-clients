import { AppText, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

const CARD_WIDTH = 190;
const CARD_HEIGHT = 116;

/** Illustration of 18: three stacked pass cards, the front one with the code "••• •••". */
export function PassesEmptyIllustration() {
  const theme = useTheme();
  const cardStyle = {
    borderRadius: theme.radii.card,
    borderColor: theme.colors.border,
  };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.stack}
    >
      <View
        style={[
          styles.card,
          styles.backCard,
          cardStyle,
          { backgroundColor: theme.colors.surfaceAlternate },
        ]}
      />
      <View
        style={[
          styles.card,
          styles.middleCard,
          cardStyle,
          { backgroundColor: theme.colors.surface },
        ]}
      />
      <View
        style={[
          styles.card,
          styles.frontCard,
          cardStyle,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <View
          style={[
            styles.line,
            { backgroundColor: theme.colors.status.neutral.border },
          ]}
        />
        <AppText
          style={{
            fontFamily: theme.fonts.numeric.bold,
            fontSize: theme.fontSizes.heading,
            letterSpacing: theme.letterSpacing.code,
            color: theme.colors.textPlaceholder,
          }}
        >
          {copy.passes.empty.illustrationCode}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { width: CARD_WIDTH + 40, height: CARD_HEIGHT + 44, alignItems: "center" },
  card: {
    position: "absolute",
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderWidth: 1,
  },
  backCard: { top: 0, transform: [{ rotate: "-8deg" }, { scale: 0.9 }] },
  middleCard: { top: 14, transform: [{ rotate: "5deg" }, { scale: 0.95 }] },
  frontCard: {
    top: 32,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  line: { width: 72, height: 8, borderRadius: 4 },
});
