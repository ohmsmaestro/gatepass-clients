// 95 · Menu (GuardMenu.dc.html)
import { formatDuration, formatTime } from "@gatepass/core";
import { AppText, Icon, Screen, StatusPill } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
import { useDeviceStore } from "../../../state/deviceStore";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { Eyebrow } from "../../../ui/Eyebrow";
import { GuardAvatar, guardInitials } from "../../../ui/GuardAvatar";
import { GuardIcon } from "../../../ui/GuardIcon";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { StatTiles } from "../../../ui/gate/StatTiles";
import { useGateCounts } from "../../scan/hooks/useGateCounts";
import { templateNameOf } from "../model/shiftRoster";

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;

/** The guard, the shift so far, and the ways out of the scanner. */
export function GuardMenu() {
  const navigation = useNavigation<GuardStackNavigation>();
  const estate = useDeviceStore((device) => device.estate);
  const gate = useDeviceStore((device) => device.gate);
  const session = useGuardSessionStore((store) => store.session);
  const syncStatus = useSyncStatus();
  const nowMilliseconds = useTrustedNow();
  const { counters, insideCount } = useGateCounts();
  const [templateName] = useState(() =>
    session === null ? null : templateNameOf(session.guardId),
  );

  const minutesLeft =
    session?.rosteredEnd == null
      ? null
      : Math.round(
          (Date.parse(session.rosteredEnd) - nowMilliseconds) /
            MILLISECONDS_PER_MINUTE,
        );
  const syncTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        onBackPress={() => navigation.goBack()}
        backLabel={copy.common.back}
        title={copy.menu.title}
      />
      <View style={styles.identity}>
        <GuardAvatar
          initials={guardInitials(session?.guardFirstName ?? "")}
          diameter={56}
        />
        <View style={styles.identityText}>
          <AppText variant="section">
            {`${session?.guardFirstName ?? ""} ${session?.guardLastName ?? ""}`.trim()}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {copy.menu.role(estate?.name ?? "")}
          </AppText>
        </View>
        <StatusPill tone="allow" label={copy.menu.onDuty} />
      </View>

      <ListCard style={styles.shiftCard}>
        <AppText weight="semiBold">
          {copy.menu.shiftTitle(gate?.name ?? "", templateName)}
        </AppText>
        <AppText variant="bodySmall" tone="secondary">
          {minutesLeft === null
            ? copy.menu.notRostered
            : minutesLeft >= 0
              ? copy.menu.timeLeft(
                  Math.floor(minutesLeft / MINUTES_PER_HOUR),
                  minutesLeft % MINUTES_PER_HOUR,
                )
              : copy.menu.timeOver(formatDuration(-minutesLeft))}
        </AppText>
      </ListCard>
      <StatTiles
        tiles={[
          { label: copy.menu.entries, value: counters.entries },
          { label: copy.menu.insideNow, value: insideCount, tone: "green" },
          { label: copy.menu.denied, value: counters.denied, tone: "red" },
        ]}
      />

      <Eyebrow>{copy.menu.thisGate}</Eyebrow>
      <ListCard>
        <IconRow
          icon={
            <Icon
              name="document"
              size={20}
              color={iconRowToneColor("green")}
            />
          }
          title={copy.menu.shiftLog}
          subtitle={copy.menu.shiftLogDetail}
          onPress={() => navigation.navigate("GuardShiftLog")}
        />
        <IconRow
          hasDivider
          icon={
            <GuardIcon
              name="people"
              size={20}
              color={iconRowToneColor("green")}
            />
          }
          title={copy.menu.onSiteNow}
          subtitle={copy.menu.visitorsInside(insideCount)}
          onPress={() => navigation.navigate("GuardOnSite")}
        />
        <IconRow
          hasDivider
          tone={syncStatus.tone}
          icon={
            <Icon
              name="refresh"
              size={20}
              color={iconRowToneColor(syncStatus.tone)}
            />
          }
          title={copy.menu.sync}
          subtitle={copy.menu.lastSynced(syncTime)}
          trailing={
            <StatusPill
              tone={syncStatus.tone === "green" ? "allow" : "check"}
              label={
                syncStatus.kind === "synced"
                  ? copy.menu.upToDate
                  : syncStatus.kind === "syncing"
                    ? copy.menu.syncing
                    : syncStatus.kind === "checkClock"
                      ? copy.sync.checkClock
                      : copy.menu.offlineWaiting(syncStatus.pendingCount)
              }
            />
          }
          onPress={() => navigation.navigate("GuardSync")}
        />
      </ListCard>

      <Eyebrow>{copy.menu.you}</Eyebrow>
      <ListCard>
        <IconRow
          tone="grey"
          icon={
            <Icon name="lock" size={20} color={iconRowToneColor("grey")} />
          }
          title={copy.menu.changePin}
          subtitle={copy.menu.changePinDetail}
          onPress={() => navigation.navigate("GuardChangePin")}
        />
        <IconRow
          hasDivider
          tone="grey"
          icon={
            <GuardIcon name="call" size={20} color={iconRowToneColor("grey")} />
          }
          title={copy.menu.callOffice}
          onPress={() => navigation.navigate("GuardCalling")}
        />
        <IconRow
          hasDivider
          tone="red"
          icon={
            <Icon name="warning" size={20} color={iconRowToneColor("red")} />
          }
          title={copy.menu.emergency}
          subtitle={copy.menu.emergencyDetail}
          onPress={() => navigation.navigate("GuardSOS")}
        />
      </ListCard>

      <ListCard>
        <IconRow
          tone="red"
          icon={
            <Icon
              name="signOut"
              size={20}
              color={guardDarkColors.danger.foreground}
            />
          }
          title={copy.menu.endShift}
          onPress={() => navigation.navigate("GuardHandover")}
        />
      </ListCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 24, gap: 14 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityText: { flex: 1, gap: 2 },
  shiftCard: { padding: 16, gap: 2 },
});
