// 74 · Gate home / scan (GuardScan.dc.html)
import {
  GATE_CODE_LENGTH,
  formatDuration,
  formatTime,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Screen,
  SegmentedControl,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Linking,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { environment } from "../../../app/env";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { overstaySeconds } from "../../../domain/visits/visitRules";
import { copy } from "../../../i18n/en";
import { QrScanner, useCameraAccess } from "../../../services/camera/QrScanner";
import {
  type GateVerification,
  verifyScannedText,
  verifyTypedCode,
} from "../../../services/gate/gateService";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
import { useBatteryStore } from "../../../services/telemetry/deviceTelemetry";
import { noteGuardActivity } from "../../../services/updates/guardActivity";
import { useDeviceStore } from "../../../state/deviceStore";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { GuardAvatar, guardInitials } from "../../../ui/GuardAvatar";
import { GuardIcon } from "../../../ui/GuardIcon";
import { CodeKeypad } from "../../../ui/gate/CodeKeypad";
import { StatTiles } from "../../../ui/gate/StatTiles";
import { SyncChip } from "../../../ui/gate/SyncChip";
import { useGateCounts } from "../hooks/useGateCounts";
import { useScannerDim } from "../hooks/useScannerDim";

type VerifyMode = "scan" | "code";

const VIEWFINDER_EDGE = 210;
const VIEWFINDER_RADIUS = 24;
const BRACKET_EDGE = 36;
const BRACKET_WIDTH = 4;
const SCAN_LINE_MILLISECONDS = 1800;
/** "Can't read it?" appears after this long with no code read. */
const NO_DECODE_HINT_MILLISECONDS = 8_000;
/** The same code is not verified twice within this time. */
const REPEAT_SCAN_MILLISECONDS = 3_000;
/** The camera rests after this long without a code read; a tap wakes it. */
const CAMERA_IDLE_MILLISECONDS = 30_000;
const SECONDS_PER_MINUTE = 60;

/**
 * The hub of a shift: scan a QR or type a code, and every verdict comes
 * back here. Verification is local, so the screen works with no signal.
 */
export function GuardScan() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const isFocused = useIsFocused();
  const showToast = useToast();
  useKeepAwake();
  // Awake all shift, dim after two minutes left alone (GRD-138).
  useScannerDim(isFocused && !environment.designPreview);

  const estate = useDeviceStore((device) => device.estate);
  const gate = useDeviceStore((device) => device.gate);
  const session = useGuardSessionStore((store) => store.session);
  const syncStatus = useSyncStatus();
  const batteryWarning = useBatteryStore((battery) => battery.warning);
  const nowMilliseconds = useTrustedNow();
  const { counters, insideCount } = useGateCounts();
  const savedPassCount = useLiveQuery(["passes"], () =>
    gateCache.countSaved(),
  );
  const mostOverstayed = useLiveQuery(
    ["visits_inside"],
    () =>
      gateCache
        .visitsInside()
        .map((visit) => ({
          visit,
          seconds: overstaySeconds(
            visit.allowedUntilMilliseconds,
            nowMilliseconds,
          ),
        }))
        .filter((entry) => entry.seconds > 0)
        .sort((first, second) => second.seconds - first.seconds)[0] ?? null,
    [nowMilliseconds],
  );

  const [mode, setMode] = useState<VerifyMode>("scan");
  const [code, setCode] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [hasCameraError, setHasCameraError] = useState(false);
  const [hasNoDecodeHint, setHasNoDecodeHint] = useState(false);
  const [simulatedToken, setSimulatedToken] = useState("");
  const [isCameraPaused, setIsCameraPaused] = useState(false);
  /** Goes up with every code read, which restarts the idle timer. */
  const [decodeCount, setDecodeCount] = useState(0);
  const { access } = useCameraAccess();
  const isBusy = useRef(false);
  const lastScan = useRef({ text: "", atMilliseconds: 0 });

  const openVerdict = useCallback(
    (verification: GateVerification) => {
      navigation.navigate(verification.result.screen, { verification });
    },
    [navigation],
  );

  const handleScannedText = useCallback(
    async (text: string) => {
      const wallNow = Date.now();
      if (
        isBusy.current ||
        (lastScan.current.text === text &&
          wallNow - lastScan.current.atMilliseconds < REPEAT_SCAN_MILLISECONDS)
      ) {
        return;
      }
      isBusy.current = true;
      lastScan.current = { text, atMilliseconds: wallNow };
      // A code read counts as the guard being there: a dim screen wakes.
      noteGuardActivity();
      setDecodeCount((currentCount) => currentCount + 1);
      setIsVerifying(true);
      const verification = await verifyScannedText(text);
      setIsVerifying(false);
      isBusy.current = false;
      if (verification === null) {
        showToast(copy.scan.notGatepassCode);
        return;
      }
      setHasNoDecodeHint(false);
      openVerdict(verification);
    },
    [openVerdict, showToast],
  );

  async function handleVerifyCode() {
    if (isBusy.current || code.length !== GATE_CODE_LENGTH) {
      return;
    }
    isBusy.current = true;
    setIsVerifying(true);
    const verification = await verifyTypedCode(code);
    setIsVerifying(false);
    isBusy.current = false;
    if (verification === null) {
      return;
    }
    setCode("");
    openVerdict(verification);
  }

  // Coming back from a verdict: a fresh scanner, torch off.
  useEffect(() => {
    if (!isFocused) {
      setIsTorchOn(false);
      setHasNoDecodeHint(false);
      setIsCameraPaused(false);
    }
  }, [isFocused]);

  const canScan =
    mode === "scan" && isFocused && access === "granted" && !hasCameraError;
  const isScanning = canScan && !isCameraPaused;
  // Battery (GRD-NFR-008): the camera stops after 30 s without a code read
  // and starts again when the guard taps the viewfinder.
  useEffect(() => {
    if (!isScanning) {
      return;
    }
    const idleTimer = setTimeout(() => {
      setIsCameraPaused(true);
      setIsTorchOn(false);
    }, CAMERA_IDLE_MILLISECONDS);
    return () => clearTimeout(idleTimer);
  }, [isScanning, decodeCount]);
  useEffect(() => {
    if (!isScanning) {
      return;
    }
    const hintTimer = setTimeout(
      () => setHasNoDecodeHint(true),
      NO_DECODE_HINT_MILLISECONDS,
    );
    return () => clearTimeout(hintTimer);
  }, [isScanning]);

  const scanLine = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isScanning) {
      return;
    }
    const sweep = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLine, {
          toValue: 1,
          duration: SCAN_LINE_MILLISECONDS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanLine, {
          toValue: 0,
          duration: SCAN_LINE_MILLISECONDS,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    );
    sweep.start();
    return () => sweep.stop();
  }, [isScanning, scanLine]);

  const chipLabel =
    syncStatus.kind === "checkClock"
      ? copy.scan.chipCheckClock
      : syncStatus.kind === "offline"
        ? copy.scan.chipOffline
        : syncStatus.kind === "syncing"
          ? copy.scan.chipSyncing
          : copy.scan.chipSynced;

  return (
    <Screen
      isScrollable={false}
      contentStyle={styles.content}
      footer={
        <View style={styles.bottomBar}>
          <View style={styles.bottomButton}>
            <Button
              variant="secondary"
              label={copy.scan.noPass}
              onPress={() => navigation.navigate("GuardWalkIn")}
            />
          </View>
          <View style={styles.bottomButton}>
            <Button
              variant="secondary"
              label={copy.scan.onSite}
              accessibilityLabel={copy.scan.onSiteCount(insideCount)}
              onPress={() => navigation.navigate("GuardOnSite")}
            />
            {insideCount > 0 ? (
              <View
                pointerEvents="none"
                style={[
                  styles.countBadge,
                  {
                    borderRadius: theme.radii.pill,
                    backgroundColor: guardDarkColors.brand.green,
                  },
                ]}
              >
                <AppText
                  variant="meta"
                  weight="bold"
                  style={{ color: guardDarkColors.text.onBrand }}
                >
                  {String(insideCount)}
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
      }
    >
      <View style={styles.header}>
        <GuardAvatar
          initials={guardInitials(session?.guardFirstName ?? "")}
          diameter={44}
        />
        <View style={styles.headerText}>
          <AppText variant="section" numberOfLines={1}>
            {gate?.name ?? ""}
          </AppText>
          <AppText variant="meta" tone="secondary" numberOfLines={1}>
            {copy.scan.subtitle(
              estate?.name ?? "",
              session?.rosteredEnd ? formatTime(session.rosteredEnd) : null,
            )}
          </AppText>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.scan.sosLabel}
          onPress={() => navigation.navigate("GuardSOS")}
          style={[
            styles.headerPill,
            {
              borderRadius: theme.radii.pill,
              backgroundColor: guardDarkColors.danger.background,
            },
          ]}
        >
          <AppText
            variant="bodySmall"
            weight="bold"
            style={{ color: guardDarkColors.danger.foreground }}
          >
            {copy.scan.sos}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.scan.menu}
          onPress={() => navigation.navigate("GuardMenu")}
          style={[
            styles.headerPill,
            {
              borderRadius: theme.radii.pill,
              backgroundColor: guardDarkColors.background.card,
            },
          ]}
        >
          <AppText variant="bodySmall" weight="semiBold">
            {copy.scan.menu}
          </AppText>
        </Pressable>
      </View>

      <StatTiles
        tiles={[
          { label: copy.scan.entries, value: counters.entries },
          { label: copy.scan.inside, value: insideCount, tone: "green" },
          { label: copy.scan.denied, value: counters.denied, tone: "red" },
        ]}
      />

      {batteryWarning !== null ? (
        <Banner tone="check" icon="warning" message={copy.common.batteryLow} />
      ) : null}
      {syncStatus.hasOutboxWarning ? (
        <Banner tone="check" icon="warning" message={copy.scan.outboxWarning} />
      ) : mostOverstayed !== null ? (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            navigation.navigate("GuardCheckOut", {
              visitId: mostOverstayed.visit.id,
            })
          }
        >
          <Banner
            tone="check"
            icon="clock"
            message={copy.scan.overstayBanner(
              mostOverstayed.visit.visitorName,
              formatDuration(
                Math.max(
                  1,
                  Math.floor(mostOverstayed.seconds / SECONDS_PER_MINUTE),
                ),
              ),
            )}
          />
        </Pressable>
      ) : null}

      <View style={styles.modeRow}>
        <View style={styles.modeControl}>
          <SegmentedControl
            accessibilityLabel={copy.scan.modeLabel}
            options={[
              { value: "scan", label: copy.scan.scanQr },
              { value: "code", label: copy.scan.enterCode },
            ]}
            value={mode}
            onChangeValue={setMode}
          />
        </View>
        <SyncChip
          label={chipLabel}
          tone={syncStatus.tone}
          onPress={() => navigation.navigate("GuardSync")}
        />
      </View>

      {mode === "scan" ? (
        <View style={styles.scanArea}>
          <View
            style={[
              styles.viewfinder,
              { backgroundColor: guardDarkColors.background.card },
            ]}
          >
            {access === "granted" && !hasCameraError ? (
              <>
                <QrScanner
                  isActive={isScanning && !isVerifying}
                  isTorchOn={isTorchOn}
                  onCode={(text) => void handleScannedText(text)}
                  onError={() => setHasCameraError(true)}
                />
                <Animated.View
                  style={[
                    styles.scanLine,
                    {
                      backgroundColor: guardDarkColors.brand.green,
                      transform: [
                        {
                          translateY: scanLine.interpolate({
                            inputRange: [0, 1],
                            outputRange: [16, VIEWFINDER_EDGE - 16],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </>
            ) : (
              <View style={styles.viewfinderMessage}>
                <AppText variant="bodySmall" weight="semiBold" align="center">
                  {hasCameraError
                    ? copy.scan.cameraError
                    : copy.scan.cameraPermission}
                </AppText>
                {!hasCameraError && access === "denied" ? (
                  <Button
                    dimension="small"
                    variant="secondary"
                    label={copy.scan.openSettings}
                    onPress={() => void Linking.openSettings()}
                  />
                ) : null}
              </View>
            )}
            {canScan && isCameraPaused ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.scan.cameraPaused}
                onPress={() => setIsCameraPaused(false)}
                style={[
                  StyleSheet.absoluteFill,
                  styles.viewfinderMessage,
                  { backgroundColor: guardDarkColors.background.card },
                ]}
              >
                <AppText variant="bodySmall" weight="semiBold" align="center">
                  {copy.scan.cameraPaused}
                </AppText>
              </Pressable>
            ) : null}
            {(["topLeft", "topRight", "bottomLeft", "bottomRight"] as const).map(
              (corner) => (
                <View
                  key={corner}
                  pointerEvents="none"
                  style={[
                    styles.bracket,
                    styles[corner],
                    { borderColor: guardDarkColors.brand.green },
                  ]}
                />
              ),
            )}
          </View>
          <AppText weight="semiBold" align="center">
            {hasCameraError
              ? copy.scan.cameraError
              : access !== "granted"
                ? copy.scan.cameraPermissionHelp
                : hasNoDecodeHint && !isCameraPaused
                  ? copy.scan.cannotRead
                  : copy.scan.pointAtQr}
          </AppText>
          <AppText variant="meta" tone="secondary" align="center">
            {copy.scan.worksOffline(savedPassCount)}
          </AppText>
          {isScanning ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel={
                isTorchOn ? copy.scan.torchOff : copy.scan.torchOn
              }
              accessibilityState={{ checked: isTorchOn }}
              onPress={() => setIsTorchOn((wasOn) => !wasOn)}
              style={[
                styles.torch,
                {
                  borderRadius: theme.radii.pill,
                  backgroundColor: isTorchOn
                    ? guardDarkColors.brand.green
                    : guardDarkColors.background.card,
                },
              ]}
            >
              <GuardIcon
                name="torch"
                size={22}
                color={
                  isTorchOn
                    ? guardDarkColors.text.onBrand
                    : guardDarkColors.text.primary
                }
              />
            </Pressable>
          ) : null}
          {environment.simulateScan ? (
            <View style={styles.simulate}>
              <TextInput
                accessibilityLabel={copy.scan.simulateScanPlaceholder}
                value={simulatedToken}
                onChangeText={setSimulatedToken}
                placeholder={copy.scan.simulateScanPlaceholder}
                placeholderTextColor={guardDarkColors.text.tertiary}
                autoCapitalize="none"
                autoCorrect={false}
                maxFontSizeMultiplier={guardDarkSizes.maximumFontSizeMultiplier}
                style={[
                  styles.simulateField,
                  {
                    borderRadius: theme.radii.tile,
                    borderColor: guardDarkColors.border.subtle,
                    color: guardDarkColors.text.primary,
                    fontFamily: theme.fonts.interface.regular,
                  },
                ]}
              />
              <Button
                dimension="small"
                variant="secondary"
                label={copy.scan.simulateScan}
                onPress={() => void handleScannedText(simulatedToken.trim())}
              />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.codeArea}>
          <CodeKeypad
            value={code}
            length={GATE_CODE_LENGTH}
            onChangeValue={setCode}
            codeLabel={copy.scan.codeLabel}
            clearLabel={copy.scan.clear}
            deleteLabel={copy.common.deleteKey}
          />
          {code.length === GATE_CODE_LENGTH ? (
            <Button
              label={copy.scan.verifyCode}
              isLoading={isVerifying}
              onPress={() => void handleVerifyCode()}
            />
          ) : (
            <View style={{ height: guardDarkSizes.button }} />
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingTop: 8, gap: 12 },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerText: { flex: 1 },
  headerPill: {
    minHeight: 40,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  modeRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  modeControl: { flex: 1 },
  scanArea: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10 },
  viewfinder: {
    width: VIEWFINDER_EDGE,
    height: VIEWFINDER_EDGE,
    borderRadius: VIEWFINDER_RADIUS,
    overflow: "hidden",
    marginBottom: 6,
  },
  viewfinderMessage: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 12,
  },
  scanLine: {
    position: "absolute",
    left: 18,
    right: 18,
    top: 0,
    height: 2,
    borderRadius: 1,
  },
  bracket: {
    position: "absolute",
    width: BRACKET_EDGE,
    height: BRACKET_EDGE,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: BRACKET_WIDTH,
    borderLeftWidth: BRACKET_WIDTH,
    borderTopLeftRadius: VIEWFINDER_RADIUS,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: BRACKET_WIDTH,
    borderRightWidth: BRACKET_WIDTH,
    borderTopRightRadius: VIEWFINDER_RADIUS,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: BRACKET_WIDTH,
    borderLeftWidth: BRACKET_WIDTH,
    borderBottomLeftRadius: VIEWFINDER_RADIUS,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: BRACKET_WIDTH,
    borderRightWidth: BRACKET_WIDTH,
    borderBottomRightRadius: VIEWFINDER_RADIUS,
  },
  torch: {
    width: guardDarkSizes.minimumHit,
    height: guardDarkSizes.minimumHit,
    alignItems: "center",
    justifyContent: "center",
  },
  simulate: { alignSelf: "stretch", flexDirection: "row", gap: 8 },
  simulateField: { flex: 1, borderWidth: 1, paddingHorizontal: 12 },
  codeArea: { flex: 1, justifyContent: "center", gap: 14 },
  bottomBar: { flexDirection: "row", gap: 10 },
  bottomButton: { flex: 1 },
  countBadge: {
    position: "absolute",
    top: -6,
    right: -4,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
});
