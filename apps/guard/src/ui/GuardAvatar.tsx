import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";

export type GuardAvatarTone = "green" | "amber" | "grey";

interface GuardAvatarProps {
  /** One or two letters: "MU". */
  initials: string;
  /** Diameter in points: 44 in a list row, 56 on 68, 72 on 71. */
  diameter?: number;
  tone?: GuardAvatarTone;
}

const DEFAULT_DIAMETER = 44;
const INITIALS_SIZE_RATIO = 0.36;

/** "Musa Abubakar" → "MU": the artboards use the first two letters of the first name. */
export function guardInitials(firstName: string): string {
  return firstName.trim().slice(0, 2).toUpperCase();
}

/** Round initials avatar. Hidden from screen readers: the name beside it is read. */
export function GuardAvatar({
  initials,
  diameter = DEFAULT_DIAMETER,
  tone = "green",
}: GuardAvatarProps) {
  const theme = useTheme();
  const toneColors = {
    green: {
      background: guardDarkColors.brand.greenTint,
      text: guardDarkColors.brand.green,
    },
    amber: {
      background: guardDarkColors.warning.background,
      text: guardDarkColors.warning.foreground,
    },
    grey: {
      background: guardDarkColors.border.subtle,
      text: guardDarkColors.text.secondary,
    },
  }[tone];
  const fontSize = Math.round(diameter * INITIALS_SIZE_RATIO);

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        {
          width: diameter,
          height: diameter,
          borderRadius: theme.radii.pill,
          backgroundColor: toneColors.background,
        },
      ]}
    >
      <AppText
        weight="bold"
        style={{ color: toneColors.text, fontSize, lineHeight: fontSize + 4 }}
      >
        {initials}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
});
