// 89 · Check out (GuardCheckOut.dc.html)
import { formatDuration, formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Icon,
  Screen,
  StatusPill,
  initialsOf,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { overstaySeconds } from "../../../domain/visits/visitRules";
import { copy } from "../../../i18n/en";
import {
  visitCheckOutLabel,
  checkOutVisitor,
} from "../../../services/gate/gateService";
import { useTrustedNow } from "../../../services/sync/useSyncStatus";
import { useDeviceStore } from "../../../state/deviceStore";
import { Eyebrow } from "../../../ui/Eyebrow";
import { GuardAvatar } from "../../../ui/GuardAvatar";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";

const MILLISECONDS_PER_MINUTE = 60_000;
const SECONDS_PER_MINUTE = 60;
const CLOCK_REFRESH_MILLISECONDS = 20_000;

/**
 * The detailed exit: a held ID to hand back, a vehicle to look at, an
 * overstay to note. "Confirm check-out" stays disabled until a held ID is
 * marked returned; the exit is saved on the phone before the screen closes.
 */
export function GuardCheckOut() {
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"GuardCheckOut">>();
  const visitId = route.params?.visitId ?? null;
  const gate = useDeviceStore((device) => device.gate);
  const nowMilliseconds = useTrustedNow(CLOCK_REFRESH_MILLISECONDS);
  const [visit] = useState(() =>
    visitId === null ? null : gateCache.visitById(visitId),
  );
  const [isIdReturned, setIsIdReturned] = useState(false);
  const [isVehicleChecked, setIsVehicleChecked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [problem, setProblem] = useState<"notInside" | "failed" | null>(
    visit !== null && visit.status !== "INSIDE" ? "notInside" : null,
  );

  function close() {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("GuardOnSite");
    }
  }

  if (visit === null) {
    return (
      <Screen contentStyle={styles.content}>
        <ScreenHeader
          onBackPress={close}
          backLabel={copy.common.back}
          title={copy.checkOut.title}
        />
        <Banner tone="check" message={copy.checkOut.alreadyOut} />
      </Screen>
    );
  }

  const overstay = overstaySeconds(
    visit.allowedUntilMilliseconds,
    nowMilliseconds,
  );
  const hasPlate = visit.plate !== null && visit.plate !== "";
  const canConfirm =
    problem !== "notInside" && (!visit.isIdHeld || isIdReturned);

  async function handleConfirm() {
    if (visit === null) {
      return;
    }
    setIsSaving(true);
    const outcome = await checkOutVisitor({
      visit,
      isIdReturned,
      isVehicleChecked,
      isQuick: false,
    });
    setIsSaving(false);
    if (outcome === "checkedOut") {
      close();
    } else {
      setProblem(outcome);
    }
  }

  const rows = [
    {
      label: copy.checkOut.cameIn,
      value: formatTime(visit.checkedInAtMilliseconds),
    },
    ...(visit.allowedUntilMilliseconds === null
      ? []
      : [
          {
            label: copy.checkOut.allowedUntil,
            value: formatTime(visit.allowedUntilMilliseconds),
          },
        ]),
    {
      label: copy.checkOut.timeOnSite,
      value: formatDuration(
        Math.max(
          1,
          Math.floor(
            (nowMilliseconds - visit.checkedInAtMilliseconds) /
              MILLISECONDS_PER_MINUTE,
          ),
        ),
      ),
    },
    {
      label: copy.checkOut.leftBy,
      value: copy.checkOut.leftByValue(gate?.name ?? ""),
    },
  ];

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          label={copy.checkOut.confirm(formatTime(nowMilliseconds))}
          isLoading={isSaving}
          disabled={!canConfirm}
          onPress={() => void handleConfirm()}
        />
      }
    >
      <ScreenHeader
        onBackPress={close}
        backLabel={copy.common.back}
        title={copy.checkOut.title}
      />
      <View style={styles.identity}>
        <GuardAvatar
          initials={initialsOf(visit.visitorName)}
          diameter={56}
          tone={overstay > 0 ? "amber" : "green"}
        />
        <View style={styles.identityText}>
          <AppText variant="section">
            {copy.onSite.nameWithOthers(visit.visitorName, visit.partySize - 1)}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {`${visitCheckOutLabel(visit)} · ${visit.unitLabel}`}
          </AppText>
        </View>
        {overstay > 0 ? (
          <StatusPill tone="check" label={copy.checkOut.overstayed} />
        ) : null}
      </View>

      {problem === "notInside" ? (
        <Banner tone="check" message={copy.checkOut.alreadyOut} />
      ) : problem === "failed" ? (
        <Banner tone="deny" announce="alert" message={copy.pass.couldNotSave} />
      ) : null}

      <ListCard style={styles.card}>
        {rows.map((row, rowPosition) => (
          <View
            key={row.label}
            style={[
              styles.row,
              rowPosition > 0
                ? {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: guardDarkColors.border.subtle,
                  }
                : null,
            ]}
          >
            <AppText variant="bodySmall" tone="secondary">
              {row.label}
            </AppText>
            <AppText variant="bodySmall" weight="semiBold">
              {row.value}
            </AppText>
          </View>
        ))}
      </ListCard>

      {overstay > 0 ? (
        <Banner
          tone="check"
          icon="clock"
          message={copy.checkOut.overstayBox(
            formatDuration(
              Math.max(1, Math.floor(overstay / SECONDS_PER_MINUTE)),
            ),
            visit.unitLabel,
          )}
        />
      ) : null}

      {visit.isIdHeld || hasPlate ? (
        <>
          <Eyebrow>{copy.checkOut.beforeTheyGo}</Eyebrow>
          <ListCard>
            {visit.isIdHeld ? (
              <IconRow
                tone={isIdReturned ? "green" : "amber"}
                icon={
                  <Icon
                    name={isIdReturned ? "check" : "card"}
                    size={20}
                    color={iconRowToneColor(isIdReturned ? "green" : "amber")}
                  />
                }
                title={copy.checkOut.returnId}
                subtitle={copy.checkOut.heldSince(
                  formatTime(visit.checkedInAtMilliseconds),
                )}
                trailing={
                  <StatusPill
                    tone={isIdReturned ? "allow" : "neutral"}
                    label={
                      isIdReturned
                        ? copy.checkOut.returned
                        : copy.checkOut.tapWhenDone
                    }
                  />
                }
                onPress={() => setIsIdReturned((wasReturned) => !wasReturned)}
              />
            ) : null}
            {hasPlate ? (
              <IconRow
                hasDivider={visit.isIdHeld}
                tone={isVehicleChecked ? "green" : "grey"}
                icon={
                  <Icon
                    name={isVehicleChecked ? "check" : "search"}
                    size={20}
                    color={iconRowToneColor(
                      isVehicleChecked ? "green" : "grey",
                    )}
                  />
                }
                title={copy.checkOut.checkVehicle}
                subtitle={copy.checkOut.vehicleDetail(visit.plate ?? "")}
                trailing={
                  <StatusPill
                    tone={isVehicleChecked ? "allow" : "neutral"}
                    label={
                      isVehicleChecked
                        ? copy.checkOut.done
                        : copy.checkOut.tapWhenDone
                    }
                  />
                }
                onPress={() => setIsVehicleChecked((wasChecked) => !wasChecked)}
              />
            ) : null}
          </ListCard>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 24, gap: 16 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityText: { flex: 1, gap: 2 },
  card: { paddingHorizontal: 16 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
  },
});
