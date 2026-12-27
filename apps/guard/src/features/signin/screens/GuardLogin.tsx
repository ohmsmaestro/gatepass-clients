// 70 · Shift sign-in (GuardLogin.dc.html)
import {
  AppText,
  Banner,
  Button,
  Screen,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { formatTime } from "@gatepass/core";
import { useDeviceIntegrity } from "@gatepass/mobile-shell/device-integrity";
import { guardDarkColors } from "@gatepass/tokens";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { environment } from "../../../app/env";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import type { GuardPickerRow } from "../../../domain/roster/guardPicker";
import { copy } from "../../../i18n/en";
import { refreshLockout } from "../../../services/session/lockoutService";
import { syncGuardDirectory } from "../../../services/sync/guardDirectorySync";
import { useSyncStatus } from "../../../services/sync/useSyncStatus";
import { useDeviceStore } from "../../../state/deviceStore";
import { useAppUpdateStore } from "../../../state/appUpdateStore";
import { useSignInNoticeStore } from "../../../state/signInNoticeStore";
import { BrandRow } from "../../../ui/BrandRow";
import { Eyebrow } from "../../../ui/Eyebrow";
import { guardInitials } from "../../../ui/GuardAvatar";
import { GuardIcon } from "../../../ui/GuardIcon";
import { GuardRow } from "../../../ui/GuardRow";
import { ListCard } from "../../../ui/ListCard";
import { SearchField } from "../../../ui/SearchField";
import { useGuardPicker } from "../hooks/useGuardPicker";
import { guardRowText } from "../model/guardRowText";

/** "Everyone else" shows three rows until "Show all 14 guards" is pressed. */
const COLLAPSED_OTHER_ROW_COUNT = 3;

/**
 * "This phone isn't locked to Gatepass" (GRD-125). The app has no kiosk
 * module yet, so it never starts lock-task mode and cannot ask Android
 * whether the phone is managed: every phone counts as not locked, and a
 * build with `KIOSK_ENFORCED = warn` says so. `off` says nothing; `on`
 * (production) is left to the kiosk module, which has to refuse to run.
 */
const IS_KIOSK_WARNING_SHOWN = environment.kioskEnforced === "warn";

/**
 * Shared-device sign-in: pick which guard is starting a shift on this gate
 * phone. The list comes from the cache, so it renders with no signal; each
 * time the screen opens the guard list is synced when the phone is online.
 *
 * Every row can be pressed: a guard with a PIN goes to 71, a guard without
 * one to the setup-code step, and any guard to 72 while the phone is locked.
 */
export function GuardLogin() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const estate = useDeviceStore((device) => device.estate);
  const gate = useDeviceStore((device) => device.gate);
  const syncStatus = useSyncStatus();
  const [searchText, setSearchText] = useState("");
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [focusCount, setFocusCount] = useState(0);
  const picker = useGuardPicker(searchText, focusCount);
  const signInNotice = useSignInNoticeStore((store) => store.notice);
  const isUpdateRequired = useAppUpdateStore((store) => store.isUpdateRequired);
  const deviceIntegrity = useDeviceIntegrity();

  useFocusEffect(
    useCallback(() => {
      setFocusCount((currentCount) => currentCount + 1);
      void syncGuardDirectory();
    }, []),
  );

  async function handleGuardPress(row: GuardPickerRow) {
    // The note about a forced sign-out has been read once a guard is chosen.
    useSignInNoticeStore.getState().setNotice(null);
    if (await refreshLockout()) {
      navigation.navigate("GuardLocked");
    } else if (row.hasPin) {
      navigation.navigate("GuardLoginPin", { guardId: row.guardId });
    } else if (row.isAwaitingPinReset) {
      // The office reset this guard's PIN: the code to type is an `RST-`
      // one, which the setup screen (`CHK-` codes) cannot take.
      navigation.navigate("GuardPinReset", { guardId: row.guardId });
    } else {
      navigation.navigate("GuardSetupCode");
    }
  }

  const isSearching = searchText.trim().length > 0;
  const hasNoGuards = picker.totalGuardCount === 0;
  const hasNoMatch =
    !hasNoGuards &&
    picker.rosteredRows.length === 0 &&
    picker.otherRows.length === 0;
  const shownOtherRows =
    isShowingAll || isSearching
      ? picker.otherRows
      : picker.otherRows.slice(0, COLLAPSED_OTHER_ROW_COUNT);
  const hasHiddenRows = shownOtherRows.length < picker.otherRows.length;

  const syncedTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);
  let syncPill: { label: string; tone: "allow" | "check" | "neutral" };
  if (syncStatus.kind === "syncing") {
    syncPill = { label: copy.login.syncing, tone: "neutral" };
  } else if (syncStatus.kind === "synced" && syncedTime !== null) {
    syncPill = { label: copy.login.synced(syncedTime), tone: "allow" };
  } else {
    syncPill = {
      label: syncedTime
        ? copy.login.offlineSynced(syncedTime)
        : copy.login.offline,
      tone: "check",
    };
  }

  function renderRows(rows: readonly GuardPickerRow[]) {
    return rows.map((row, rowPosition) => {
      const rowText = guardRowText(row);
      return (
        <GuardRow
          key={row.guardId}
          initials={guardInitials(row.firstName)}
          name={row.fullName}
          subLine={rowText.subLine}
          avatarTone={rowText.avatarTone}
          pill={rowText.pill}
          isDimmed={rowText.isDimmed}
          hasDivider={rowPosition > 0}
          onPress={() => void handleGuardPress(row)}
        />
      );
    });
  }

  return (
    <Screen contentStyle={styles.content}>
      <BrandRow
        wordmark={copy.common.wordmark}
        subLine={
          estate && gate
            ? copy.login.deviceLine(estate.name, gate.name)
            : undefined
        }
        trailing={<StatusPill tone={syncPill.tone} label={syncPill.label} />}
      />
      <AppText variant="flowHeading" style={styles.heading}>
        {copy.login.heading}
      </AppText>
      {signInNotice !== null ? (
        <Banner
          tone="check"
          announce="alert"
          message={
            signInNotice === "pinReset"
              ? copy.login.pinWasReset
              : signInNotice === "guardRemoved"
                ? copy.login.guardWasRemoved
                : copy.login.shiftWasClosed
          }
        />
      ) : null}
      {isUpdateRequired ? (
        <Banner
          tone="check"
          announce="alert"
          message={copy.common.updateRequired}
        />
      ) : null}
      {IS_KIOSK_WARNING_SHOWN ? (
        <Banner tone="check" message={copy.login.phoneNotLocked} />
      ) : null}
      {deviceIntegrity === "compromised" ? (
        <Banner
          tone="check"
          announce="alert"
          message={copy.login.phoneRooted}
        />
      ) : null}
      <SearchField
        value={searchText}
        onChangeText={setSearchText}
        placeholder={copy.login.searchPlaceholder(picker.totalGuardCount)}
      />

      {hasNoGuards || hasNoMatch ? (
        <AppText tone="secondary" accessibilityLiveRegion="polite">
          {hasNoGuards ? copy.login.noGuardsYet : copy.login.noMatch}
        </AppText>
      ) : null}

      {picker.rosteredRows.length > 0 ? (
        <View style={styles.group}>
          <Eyebrow>{copy.login.rosterEyebrow(picker.currentShiftName)}</Eyebrow>
          <ListCard>{renderRows(picker.rosteredRows)}</ListCard>
        </View>
      ) : null}

      {picker.otherRows.length > 0 ? (
        <View style={styles.group}>
          <Eyebrow>{copy.login.everyoneElseEyebrow}</Eyebrow>
          <ListCard>{renderRows(shownOtherRows)}</ListCard>
          {hasHiddenRows ? (
            <Button
              variant="link"
              dimension="medium"
              label={copy.login.showAll(picker.totalGuardCount)}
              onPress={() => setIsShowingAll(true)}
            />
          ) : null}
        </View>
      ) : null}

      <View
        style={[
          styles.infoBox,
          {
            borderRadius: theme.radii.card,
            borderColor: guardDarkColors.border.subtle,
            backgroundColor: guardDarkColors.background.cardAlternate,
          },
        ]}
      >
        <GuardIcon
          name="shield"
          size={theme.sizes.iconSmall + 2}
          color={guardDarkColors.text.secondary}
        />
        <AppText variant="bodySmall" tone="secondary" style={styles.infoText}>
          {`${copy.login.notListed} `}
          <AppText
            variant="bodySmall"
            weight="bold"
            tone="accent"
            accessibilityRole="link"
            onPress={() => navigation.navigate("GuardActivate")}
            suppressHighlighting
          >
            {copy.login.setUpNewPhone}
          </AppText>
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 24, paddingBottom: 28 },
  heading: { marginTop: 8 },
  group: { gap: 10, marginTop: 4 },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  infoText: { flex: 1 },
});
