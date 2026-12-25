import { AppText, Icon, StatusPill, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";
import { GuardAvatar, type GuardAvatarTone } from "./GuardAvatar";

interface GuardRowProps {
  initials: string;
  name: string;
  /** "Gate 1 · 7:00 am – 7:00 pm", "Off today · relief guard". */
  subLine: string;
  avatarTone: GuardAvatarTone;
  /** "Due now" (green) or "On shift" (grey). */
  pill?: { label: string; tone: "allow" | "neutral" };
  /** A guard whose shift has ended is drawn at half opacity. */
  isDimmed?: boolean;
  hasDivider?: boolean;
  onPress: () => void;
}

const DIMMED_OPACITY = 0.5;

/** One guard in the picker of 70: avatar, name, sub-line, status pill, chevron. */
export function GuardRow({
  initials,
  name,
  subLine,
  avatarTone,
  pill,
  isDimmed = false,
  hasDivider = false,
  onPress,
}: GuardRowProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, subLine, pill?.label]
        .filter(Boolean)
        .join(". ")}
      onPress={onPress}
      android_ripple={{ color: guardDarkColors.border.strong }}
      style={[
        styles.row,
        {
          minHeight: guardDarkSizes.minimumHit,
          opacity: isDimmed ? DIMMED_OPACITY : 1,
        },
        hasDivider
          ? { borderTopWidth: 1, borderTopColor: guardDarkColors.border.subtle }
          : null,
      ]}
    >
      <GuardAvatar initials={initials} tone={avatarTone} />
      <View style={styles.text}>
        <AppText variant="body" weight="bold" numberOfLines={1}>
          {name}
        </AppText>
        <AppText
          variant="label"
          weight="medium"
          tone="secondary"
          numberOfLines={2}
        >
          {subLine}
        </AppText>
      </View>
      {pill ? <StatusPill tone={pill.tone} label={pill.label} /> : null}
      <Icon
        name="chevronRight"
        size={theme.sizes.iconSmall}
        color={guardDarkColors.text.tertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  text: { flex: 1, gap: 2 },
});
