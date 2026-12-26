import {
  AppText,
  Avatar,
  Card,
  Icon,
  StatusPill,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { MemberCardView } from "../model/householdView";

interface MemberCardProps {
  member: MemberCardView;
  /** Leave out for a card that only informs (the owner, or a member's view). */
  onPress?: () => void;
}

const PILL_TONES = {
  owner: "neutral",
  active: "allow",
  pending: "check",
} as const;

/**
 * One person of the household (58): initials, name, role line, status pill
 * and the permission chips. The owner opens a member's card in the sheet.
 */
export function MemberCard({ member, onPress }: MemberCardProps) {
  const theme = useTheme();
  const cardContent = (
    <Card>
      <View style={styles.identity}>
        <Avatar
          initials={initialsOf(member.personName)}
          tone={member.pill === "owner" ? "dark" : "tint"}
        />
        <View style={styles.words}>
          <AppText variant="body" weight="semiBold">
            {member.name}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {member.roleLine}
          </AppText>
        </View>
        <StatusPill
          tone={PILL_TONES[member.pill]}
          label={copy.household.list.pill[member.pill]}
        />
        {onPress ? (
          <Icon
            name="chevronRight"
            size={18}
            color={theme.colors.textPlaceholder}
          />
        ) : null}
      </View>
      <View
        accessibilityLabel={copy.household.list.permissionsLabel}
        style={styles.chips}
      >
        {member.chips.map((chip) => (
          <StatusPill
            key={chip}
            tone="neutral"
            label={copy.household.list.chip[chip]}
          />
        ))}
      </View>
    </Card>
  );
  if (!onPress) {
    return cardContent;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.household.list.openMemberLabel(member.name)}
      onPress={onPress}
      style={({ pressed }) => ({
        transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
      })}
    >
      {cardContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  words: { flex: 1, gap: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
});
