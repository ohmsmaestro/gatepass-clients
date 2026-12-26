// 94 · Offline sync (GuardSync.dc.html)
import { formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Icon,
  Screen,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { copy } from "../../../i18n/en";
import { clockOffset } from "../../../services/clock/trustedClock";
import { requestSync } from "../../../services/sync/syncEngine";
import { useAppUpdateStore } from "../../../state/appUpdateStore";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
import { Eyebrow } from "../../../ui/Eyebrow";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SyncChip } from "../../../ui/gate/SyncChip";

const WAITING_LINES_SHOWN = 50;
const MILLISECONDS_PER_MINUTE = 60_000;

/**
 * What this phone holds and what it still owes the platform. Offline it
 * says so plainly; nothing here blocks the gate, and uploads go on their
 * own when signal returns.
 */
export function GuardSync() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const showToast = useToast();
  const syncStatus = useSyncStatus();
  const nowMilliseconds = useTrustedNow();
  const [isRequesting, setIsRequesting] = useState(false);
  const isUpdateRequired = useAppUpdateStore((store) => store.isUpdateRequired);
  const validPassCount = useLiveQuery(
    ["passes", "units"],
    () => gateCache.countValid(nowMilliseconds),
    [nowMilliseconds],
  );
  const waitingLines = useLiveQuery(["outbox_events", "outbox_requests"], () =>
    gateCache.outboxLines(WAITING_LINES_SHOWN),
  );

  const isOffline = syncStatus.kind === "offline";
  const syncTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);
  const clockMinutes = Math.round(
    Math.abs(clockOffset()) / MILLISECONDS_PER_MINUTE,
  );

  async function handleSyncNow() {
    setIsRequesting(true);
    const outcome = await requestSync("userRequest");
    setIsRequesting(false);
    if (outcome === "offline") {
      showToast(copy.sync.stillOffline);
    } else if (outcome !== "synced") {
      showToast(copy.sync.syncFailed);
    }
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          label={isOffline ? copy.sync.trySyncNow : copy.sync.syncNow}
          isLoading={isRequesting || syncStatus.kind === "syncing"}
          onPress={() => void handleSyncNow()}
        />
      }
    >
      <ScreenHeader
        onBackPress={() => navigation.goBack()}
        backLabel={copy.common.back}
        title={isOffline ? copy.sync.offlineTitle : copy.sync.onlineTitle}
        trailing={
          <SyncChip
            tone={syncStatus.tone}
            label={
              syncStatus.kind === "checkClock"
                ? copy.sync.checkClock
                : isOffline
                  ? copy.sync.noSignal
                  : syncStatus.kind === "syncing"
                    ? copy.sync.syncing
                    : copy.sync.upToDate
            }
          />
        }
      />

      {isUpdateRequired ? (
        <Banner
          tone="check"
          announce="alert"
          message={copy.common.updateRequired}
        />
      ) : null}

      {syncStatus.kind === "checkClock" ? (
        <Banner
          tone="check"
          icon="clock"
          announce="alert"
          message={
            clockMinutes >= 1
              ? copy.sync.clockWrong(clockMinutes)
              : copy.sync.clockDoubt
          }
        />
      ) : null}

      <View
        style={[
          styles.passCard,
          {
            borderRadius: theme.radii.card,
            backgroundColor: guardDarkColors.background.card,
            borderColor: guardDarkColors.border.subtle,
          },
        ]}
      >
        <Eyebrow>{copy.sync.passListTitle}</Eyebrow>
        <View style={styles.passCount}>
          <AppText
            style={{
              fontFamily: theme.fonts.numeric.bold,
              fontVariant: ["tabular-nums"],
              fontSize: theme.fontSizes.verdictWord * 0.75,
              lineHeight: theme.fontSizes.verdictWord * 0.8,
              color: guardDarkColors.brand.green,
            }}
          >
            {String(validPassCount)}
          </AppText>
          <AppText tone="secondary">
            {copy.sync.validPasses(validPassCount)}
          </AppText>
        </View>
        <AppText variant="bodySmall" tone="secondary">
          {isOffline
            ? copy.sync.lastFullSync(syncTime)
            : copy.sync.lastSynced(syncTime)}
        </AppText>
      </View>

      <Eyebrow>
        {waitingLines.length === 0
          ? copy.sync.everythingUploaded
          : `${copy.sync.waitingToUpload} · ${syncStatus.pendingCount}`}
      </Eyebrow>
      {waitingLines.length > 0 ? (
        <ListCard>
          {waitingLines.map((line, linePosition) => {
            const tone =
              line.tone === "normal"
                ? "amber"
                : line.tone === "denied"
                  ? "grey"
                  : "red";
            return (
              <IconRow
                key={line.id}
                hasDivider={linePosition > 0}
                tone={tone}
                icon={
                  <Icon
                    name={line.tone === "rejected" ? "warning" : "upload"}
                    size={20}
                    color={iconRowToneColor(tone)}
                  />
                }
                title={line.label}
                subtitle={
                  line.tone === "rejected"
                    ? copy.sync.notAccepted
                    : formatTime(line.atMilliseconds)
                }
              />
            );
          })}
        </ListCard>
      ) : null}
      {isOffline ? (
        <AppText variant="bodySmall" tone="secondary">
          {copy.sync.offlineNote}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 24, gap: 16 },
  passCard: { padding: 16, gap: 8, borderWidth: 1 },
  passCount: { flexDirection: "row", alignItems: "baseline", gap: 8 },
});
