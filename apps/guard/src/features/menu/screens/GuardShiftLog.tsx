// 96 · Shift log (GuardShiftLog.dc.html)
import { formatDayAndDate, formatTime, partOfDay } from "@gatepass/core";
import { AppText, ChipGroup, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import type {
  ShiftLogEntry,
  ShiftLogFilter,
  ShiftLogKind,
} from "../../../data/repositories/gateCache";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { mergeShiftLog } from "../../../domain/shiftLog/mergeShiftLog";
import { estateDayParts } from "../../../domain/visits/visitRules";
import { copy } from "../../../i18n/en";
import { ESTATE_UTC_OFFSET_MINUTES } from "../../../services/gate/gateService";
import { useTrustedNow } from "../../../services/sync/useSyncStatus";
import { Eyebrow } from "../../../ui/Eyebrow";
import {
  IconRow,
  type IconRowTone,
  iconRowToneColor,
} from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { usePlatformShiftLog } from "../hooks/usePlatformShiftLog";

type LogFilter = "ALL" | ShiftLogFilter;

const KIND_LOOK: Record<
  ShiftLogKind,
  { tone: IconRowTone; icon: "check" | "signOut" | "close" | "warning" | "clock" }
> = {
  SHIFT_STARTED: { tone: "grey", icon: "clock" },
  SHIFT_ENDED: { tone: "grey", icon: "clock" },
  CHECKED_IN: { tone: "green", icon: "check" },
  WALK_IN_APPROVED: { tone: "green", icon: "check" },
  CHECKED_OUT: { tone: "grey", icon: "signOut" },
  TURNED_AWAY: { tone: "red", icon: "close" },
  DENIED: { tone: "red", icon: "close" },
  INCIDENT: { tone: "amber", icon: "warning" },
  SOS: { tone: "red", icon: "warning" },
  POST_REVOCATION: { tone: "amber", icon: "warning" },
};

function groupTitle(atMilliseconds: number): string {
  const dayPart = partOfDay(atMilliseconds);
  return dayPart === "Night" ? copy.shiftLog.night : dayPart;
}

/** Entries of the day, newest first, under "Afternoon", "Morning"… headings. */
function groupByPartOfDay(entries: readonly ShiftLogEntry[]) {
  const groups: { title: string; entries: ShiftLogEntry[] }[] = [];
  for (const entry of entries) {
    const title = groupTitle(entry.atMilliseconds);
    const lastGroup = groups[groups.length - 1];
    if (lastGroup !== undefined && lastGroup.title === title) {
      lastGroup.entries.push(entry);
    } else {
      groups.push({ title, entries: [entry] });
    }
  }
  return groups;
}

/**
 * Everything that happened at this gate today, from this phone's own log,
 * so it reads the same with no signal. A small clock marks what has not
 * reached the platform yet. Online, the platform's log of the shift adds
 * the rows this phone did not write (another gate phone, the estate office).
 */
export function GuardShiftLog() {
  const navigation = useNavigation<GuardStackNavigation>();
  const nowMilliseconds = useTrustedNow();
  const [filter, setFilter] = useState<LogFilter>("ALL");
  const { dayStartMilliseconds } = estateDayParts(
    nowMilliseconds,
    ESTATE_UTC_OFFSET_MINUTES,
  );
  const localEntries = useLiveQuery(
    ["shift_log", "outbox_events"],
    () => gateCache.shiftLog(dayStartMilliseconds),
    [dayStartMilliseconds],
  );
  const platformEntries = usePlatformShiftLog();
  const entries = mergeShiftLog(
    localEntries,
    platformEntries,
    dayStartMilliseconds,
  );
  const groups = groupByPartOfDay(
    filter === "ALL"
      ? entries
      : entries.filter((entry) => entry.filter === filter),
  );

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        onBackPress={() => navigation.goBack()}
        backLabel={copy.common.back}
        title={copy.shiftLog.title}
        trailing={
          <AppText variant="meta" tone="secondary">
            {`${copy.shiftLog.today} · ${formatDayAndDate(nowMilliseconds)}`}
          </AppText>
        }
      />
      <ChipGroup
        accessibilityLabel={copy.shiftLog.filterLabel}
        options={[
          { value: "ALL", label: copy.shiftLog.all },
          { value: "IN", label: copy.shiftLog.filterIn },
          { value: "OUT", label: copy.shiftLog.filterOut },
          { value: "DENIED", label: copy.shiftLog.denied },
          { value: "INCIDENTS", label: copy.shiftLog.incidents },
        ]}
        value={filter}
        onChangeValue={setFilter}
      />
      {groups.length === 0 ? (
        <AppText tone="secondary" align="center" style={styles.empty}>
          {copy.shiftLog.empty}
        </AppText>
      ) : null}
      {groups.map((group) => (
        <View key={`${group.title}-${group.entries[0]?.eventId}`} style={styles.group}>
          <Eyebrow>{group.title}</Eyebrow>
          <ListCard>
            {group.entries.map((entry, entryPosition) => {
              const look = entry.isRejected
                ? { tone: "red" as const, icon: "warning" as const }
                : KIND_LOOK[entry.kind];
              return (
                <IconRow
                  key={entry.eventId}
                  hasDivider={entryPosition > 0}
                  tone={look.tone}
                  icon={
                    <Icon
                      name={look.icon}
                      size={20}
                      color={iconRowToneColor(look.tone)}
                    />
                  }
                  title={entry.title}
                  subtitle={
                    entry.isRejected
                      ? copy.shiftLog.notAccepted
                      : (entry.detail ?? undefined)
                  }
                  trailing={
                    <View style={styles.time}>
                      {entry.isWaitingToUpload ? (
                        <View
                          accessible
                          accessibilityLabel={copy.shiftLog.waitingToUpload}
                        >
                          <Icon
                            name="clock"
                            size={14}
                            color={guardDarkColors.warning.foreground}
                          />
                        </View>
                      ) : null}
                      <AppText variant="meta" tone="secondary">
                        {formatTime(entry.atMilliseconds)}
                      </AppText>
                    </View>
                  }
                />
              );
            })}
          </ListCard>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 24, gap: 14 },
  group: { gap: 8 },
  empty: { paddingVertical: 32 },
  time: { flexDirection: "row", alignItems: "center", gap: 4 },
});
