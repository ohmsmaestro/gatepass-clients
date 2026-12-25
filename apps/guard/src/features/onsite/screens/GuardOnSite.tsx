// 88 · Visitors inside (GuardOnSite.dc.html)
import { formatDuration, formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Screen,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import type { StoredVisit } from "../../../data/repositories/gateCache";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import {
  needsDetailedCheckOut,
  overstaySeconds,
} from "../../../domain/visits/visitRules";
import { copy } from "../../../i18n/en";
import {
  VISIT_CATEGORY_LABEL,
  checkOutVisitor,
} from "../../../services/gate/gateService";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { GuardAvatar } from "../../../ui/GuardAvatar";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SearchField } from "../../../ui/SearchField";
import { StatTiles } from "../../../ui/gate/StatTiles";
import { SyncChip } from "../../../ui/gate/SyncChip";
import { useGateCounts } from "../../scan/hooks/useGateCounts";

function recordExit(visit: StoredVisit) {
  void checkOutVisitor({
    visit,
    isIdReturned: false,
    isVehicleChecked: false,
    isQuick: true,
  });
}

/** "Out" can be undone for this long before the exit is recorded. */
const UNDO_MILLISECONDS = 10_000;
const SECONDS_PER_MINUTE = 60;

function overstayText(seconds: number): string {
  return formatDuration(Math.max(1, Math.floor(seconds / SECONDS_PER_MINUTE)));
}

/**
 * Everyone inside the estate, from this phone's own list, so it works with
 * no signal. Overstays come first. "Out" records a quick exit after ten
 * seconds unless undone; a visitor whose ID is held, who came by car or
 * who overstayed goes through 89 instead. Opened from the briefing (73),
 * before the shift has begun, the list is read-only: nothing can be
 * checked out, reported or handed over.
 */
export function GuardOnSite() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const syncStatus = useSyncStatus();
  const nowMilliseconds = useTrustedNow();
  const isReadOnly = useGuardSessionStore(
    (store) => store.session?.state !== "ON_SHIFT",
  );
  const { counters, insideCount } = useGateCounts();
  const [searchText, setSearchText] = useState("");
  const visits = useLiveQuery(
    ["visits_inside"],
    () => gateCache.visitsInside(searchText),
    [searchText],
  );
  const [leavingVisit, setLeavingVisit] = useState<StoredVisit | null>(null);
  const leaving = useRef<{
    visit: StoredVisit;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  // Leaving the screen inside the undo window still records the exit.
  useEffect(
    () => () => {
      if (leaving.current !== null) {
        clearTimeout(leaving.current.timer);
        recordExit(leaving.current.visit);
        leaving.current = null;
      }
    },
    [],
  );

  function settleLeaving() {
    if (leaving.current !== null) {
      clearTimeout(leaving.current.timer);
      recordExit(leaving.current.visit);
      leaving.current = null;
    }
  }

  function handleOut(visit: StoredVisit) {
    if (needsDetailedCheckOut(visit, nowMilliseconds)) {
      navigation.navigate("GuardCheckOut", { visitId: visit.id });
      return;
    }
    settleLeaving();
    leaving.current = {
      visit,
      timer: setTimeout(() => {
        leaving.current = null;
        setLeavingVisit(null);
        recordExit(visit);
      }, UNDO_MILLISECONDS),
    };
    setLeavingVisit(visit);
  }

  function handleUndo() {
    if (leaving.current !== null) {
      clearTimeout(leaving.current.timer);
      leaving.current = null;
    }
    setLeavingVisit(null);
  }

  const shownVisits = visits
    .filter((visit) => visit.id !== leavingVisit?.id)
    .map((visit) => ({
      visit,
      overstay: overstaySeconds(
        visit.allowedUntilMilliseconds,
        nowMilliseconds,
      ),
    }))
    .sort(
      (first, second) =>
        second.overstay - first.overstay ||
        second.visit.checkedInAtMilliseconds -
          first.visit.checkedInAtMilliseconds,
    );
  const mostOverstayed =
    shownVisits[0] !== undefined && shownVisits[0].overstay > 0
      ? shownVisits[0]
      : null;
  const syncTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);

  return (
    <Screen
      isScrollable={false}
      contentStyle={styles.content}
      footer={
        isReadOnly ? undefined : (
          <View style={styles.footer}>
            {leavingVisit !== null ? (
              <View
                accessibilityLiveRegion="polite"
                style={[
                  styles.undoBar,
                  {
                    borderRadius: theme.radii.tile,
                    backgroundColor: guardDarkColors.background.cardAlternate,
                  },
                ]}
              >
                <AppText weight="semiBold" style={styles.undoText}>
                  {`${copy.onSite.checkedOut} · ${leavingVisit.visitorName}`}
                </AppText>
                <Button
                  variant="text"
                  dimension="small"
                  isBlock={false}
                  label={copy.onSite.undo}
                  onPress={handleUndo}
                />
              </View>
            ) : null}
            <View style={styles.bottomBar}>
              <View style={styles.bottomButton}>
                <Button
                  variant="secondary"
                  label={copy.onSite.reportIncident}
                  onPress={() => navigation.navigate("GuardIncident")}
                />
              </View>
              <View style={styles.bottomButton}>
                <Button
                  variant="secondary"
                  label={copy.onSite.handOver}
                  onPress={() => navigation.navigate("GuardHandover")}
                />
              </View>
            </View>
          </View>
        )
      }
    >
      <ScreenHeader
        onBackPress={() => navigation.goBack()}
        backLabel={copy.common.back}
        title={copy.onSite.title}
        trailing={
          <SyncChip
            tone={syncStatus.tone}
            label={
              syncStatus.kind === "syncing"
                ? copy.onSite.syncing
                : syncStatus.kind === "synced" && syncTime !== null
                  ? copy.onSite.synced(syncTime)
                  : copy.onSite.offline(syncTime)
            }
            {...(isReadOnly
              ? {}
              : { onPress: () => navigation.navigate("GuardSync") })}
          />
        }
      />
      <StatTiles
        tiles={[
          { label: copy.onSite.insideNow, value: insideCount, tone: "green" },
          { label: copy.onSite.shiftEntries, value: counters.entries },
          { label: copy.onSite.denied, value: counters.denied, tone: "red" },
        ]}
      />
      <SearchField
        value={searchText}
        onChangeText={setSearchText}
        placeholder={copy.onSite.search}
      />
      {mostOverstayed !== null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint={copy.onSite.checkOut}
          disabled={isReadOnly}
          onPress={() =>
            navigation.navigate("GuardCheckOut", {
              visitId: mostOverstayed.visit.id,
            })
          }
        >
          <Banner
            tone="check"
            icon="clock"
            message={copy.onSite.overstayed(
              mostOverstayed.visit.visitorName,
              overstayText(mostOverstayed.overstay),
            )}
          />
        </Pressable>
      ) : null}
      <FlatList
        data={shownVisits}
        keyExtractor={(entry) => entry.visit.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <AppText tone="secondary" align="center" style={styles.empty}>
            {searchText.trim() === ""
              ? copy.onSite.empty
              : copy.onSite.noMatch(searchText.trim())}
          </AppText>
        }
        renderItem={({ item: { visit, overstay } }) => (
          <View
            style={[
              styles.row,
              {
                borderRadius: theme.radii.tile,
                backgroundColor: guardDarkColors.background.card,
                borderColor:
                  overstay > 0
                    ? guardDarkColors.warning.foreground
                    : guardDarkColors.border.subtle,
              },
            ]}
          >
            <GuardAvatar
              initials={initialsOf(visit.visitorName)}
              tone={overstay > 0 ? "amber" : "green"}
            />
            <View style={styles.rowText}>
              <AppText weight="semiBold" numberOfLines={1}>
                {copy.onSite.nameWithOthers(
                  visit.visitorName,
                  visit.partySize - 1,
                )}
              </AppText>
              <AppText variant="meta" tone="secondary" numberOfLines={2}>
                {copy.onSite.visitLine(
                  VISIT_CATEGORY_LABEL[visit.category],
                  visit.unitLabel,
                  formatTime(visit.checkedInAtMilliseconds),
                  visit.plate,
                )}
              </AppText>
            </View>
            {isReadOnly ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.onSite.outLabel(visit.visitorName)}
                onPress={() => handleOut(visit)}
                hitSlop={4}
                style={[
                  styles.outButton,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: guardDarkColors.border.strong,
                  },
                ]}
              >
                <AppText variant="bodySmall" weight="bold">
                  {copy.onSite.out}
                </AppText>
              </Pressable>
            )}
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingTop: 8, gap: 12 },
  list: { gap: 8, paddingBottom: 12 },
  empty: { paddingVertical: 32 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderWidth: 1,
  },
  rowText: { flex: 1, gap: 2 },
  outButton: {
    minWidth: 60,
    minHeight: guardDarkSizes.minimumHit - 4,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  footer: { gap: 10 },
  undoBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 14,
    paddingRight: 4,
    minHeight: 48,
  },
  undoText: { flex: 1 },
  bottomBar: { flexDirection: "row", gap: 10 },
  bottomButton: { flex: 1 },
});
