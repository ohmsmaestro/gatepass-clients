import { AppText, Avatar, initialsOf, useTheme } from "@gatepass/mobile-ui";
import { ScrollView, StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";

interface RecentGuestChipsProps {
  names: readonly string[];
  /** The name in the field; its chip is highlighted. */
  selectedName: string;
  onNamePress: (name: string) => void;
  isDisabled?: boolean;
}

/** Recent guests of 19 as chips (avatar and name); tapping one fills the name. */
export function RecentGuestChips({
  names,
  selectedName,
  onNamePress,
  isDisabled = false,
}: RecentGuestChipsProps) {
  const theme = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={copy.passes.newPass.recentsLabel}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.chips}
    >
      {names.map((name) => {
        const isSelected =
          name.trim().toLowerCase() === selectedName.trim().toLowerCase();
        return (
          <Pressable
            key={name}
            accessibilityRole="button"
            accessibilityLabel={name}
            accessibilityState={{ selected: isSelected, disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onNamePress(name)}
            style={[
              styles.chip,
              {
                borderRadius: theme.radii.pill,
                borderColor: isSelected
                  ? theme.colors.accent
                  : theme.colors.border,
                backgroundColor: isSelected
                  ? theme.colors.status.allow.background
                  : theme.colors.surface,
              },
            ]}
          >
            <Avatar
              initials={initialsOf(name)}
              tone="tint"
              dimension="compact"
            />
            <AppText variant="label" tone={isSelected ? "accent" : "primary"}>
              {name}
            </AppText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingLeft: 6,
    paddingRight: 14,
    borderWidth: 1,
  },
});
