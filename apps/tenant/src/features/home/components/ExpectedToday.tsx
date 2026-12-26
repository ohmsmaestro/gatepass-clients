import { formatTime } from "@gatepass/core";
import {
  AppText,
  Avatar,
  EmptyState,
  ListCard,
  ListRow,
  SectionHeading,
  StatusPill,
  TextLink,
  initialsOf,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import {
  type ExpectedVisitor,
  expectedAvatarTone,
  expectedStatusChip,
} from "../model/homeView";

interface ExpectedTodayProps {
  visitors: readonly ExpectedVisitor[];
  /** More people are expected today than the list holds (`expectedTodayMore`). */
  hasMore?: boolean;
  onAllPassesPress: () => void;
  onVisitorPress: (visitor: ExpectedVisitor) => void;
  /** Leave out for a household member who cannot make passes. */
  onMakePassPress?: () => void;
}

/**
 * "Expected today" of Home (16): time, avatar, name, the
 * platform's detail line ("Guest · until 6:00 pm") and status chip.
 * Empty: "No one expected today" with "Make a pass". The platform lists
 * the first 20; when there are more, a last row says so and opens Passes.
 */
export function ExpectedToday({
  visitors,
  hasMore = false,
  onAllPassesPress,
  onVisitorPress,
  onMakePassPress,
}: ExpectedTodayProps) {
  return (
    <View style={styles.section}>
      <SectionHeading
        title={copy.home.expected.heading}
        rightSlot={
          <TextLink
            label={copy.home.expected.allPasses}
            variant="bodySmall"
            onPress={onAllPassesPress}
          />
        }
      />
      {visitors.length === 0 ? (
        <EmptyState
          variant="inline"
          icon="ticket"
          title={copy.home.expected.empty}
          action={
            onMakePassPress
              ? { label: copy.home.expected.makePass, onPress: onMakePassPress }
              : undefined
          }
        />
      ) : (
        <ListCard accessibilityLabel={copy.home.expected.listLabel}>
          {visitors.map((visitor) => {
            const statusChip = expectedStatusChip(visitor);
            return (
              <ListRow
                key={visitor.passId}
                leading={
                  <View style={styles.leading}>
                    <AppText
                      variant="meta"
                      tone="secondary"
                      style={styles.time}
                    >
                      {formatTime(visitor.at)}
                    </AppText>
                    <Avatar
                      initials={initialsOf(visitor.name)}
                      tone={expectedAvatarTone(visitor)}
                      dimension="small"
                    />
                  </View>
                }
                title={visitor.name}
                subtitle={visitor.detail || copy.passes.type[visitor.type]}
                trailing={
                  <StatusPill tone={statusChip.tone} label={statusChip.label} />
                }
                onPress={() => onVisitorPress(visitor)}
              />
            );
          })}
          {hasMore ? (
            <ListRow
              title={copy.home.expected.more}
              onPress={onAllPassesPress}
            />
          ) : null}
        </ListCard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  leading: { flexDirection: "row", alignItems: "center", gap: 10 },
  time: { width: 58 },
});
