// 92 · Emergency (GuardSOS.dc.html)
import { AppText, Icon, RingProgress, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Vibration, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import type { SosType } from "../../../data/repositories/gateDesk";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { raiseSos } from "../../../services/sos/sosService";
import { openDialler } from "../../../services/telephony/dial";
import { useDeviceStore } from "../../../state/deviceStore";
import { RadioTileGrid } from "../../../ui/RadioTileGrid";
import { ScreenHeader } from "../../../ui/ScreenHeader";

const SOS_TYPES: readonly SosType[] = [
  "SECURITY_THREAT",
  "FIRE",
  "MEDICAL",
  "OTHER",
];
const HOLD_MILLISECONDS = 2_000;
const FRAME_MILLISECONDS = 50;
const TICK_EVERY_MILLISECONDS = 500;
const TICK_VIBRATION_MILLISECONDS = 30;
const RING_STROKE = 8;
const EMERGENCY_NUMBER = "112";

/**
 * The emergency alert. "Security threat" is selected, as designed, so the
 * alert is one hold away. Holding the button for two seconds on the
 * monotonic clock raises the alert; letting go earlier resets it. The
 * alert is saved before anything is sent, so the hold works with no signal
 * and for a guard who signed in offline; 93 shows what became of it.
 */
export function GuardSOS() {
  const navigation = useNavigation<GuardStackNavigation>();
  const gate = useDeviceStore((device) => device.gate);
  const [officePhone] = useState(() => gateDesk.visitorRules().officePhone);
  const [type, setType] = useState<SosType>("SECURITY_THREAT");
  const [heldFraction, setHeldFraction] = useState(0);
  const [hasFailed, setHasFailed] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const isRaising = useRef(false);

  function leave() {
    navigation.goBack();
  }
  useHardwareBack(leave);

  function stopHold() {
    if (holdTimer.current !== null) {
      clearInterval(holdTimer.current);
      holdTimer.current = null;
    }
  }
  useEffect(() => stopHold, []);

  async function raise(heldMilliseconds: number) {
    isRaising.current = true;
    Vibration.vibrate(200);
    const alertId = await raiseSos(type, heldMilliseconds);
    isRaising.current = false;
    if (alertId === null) {
      setHeldFraction(0);
      setHasFailed(true);
      return;
    }
    navigation.replace("GuardSOSSent", { alertId });
  }

  function handlePressIn() {
    if (isRaising.current || holdTimer.current !== null) {
      return;
    }
    setHasFailed(false);
    const startedAt = performance.now();
    let ticksGiven = 0;
    Vibration.vibrate(TICK_VIBRATION_MILLISECONDS);
    holdTimer.current = setInterval(() => {
      const heldMilliseconds = performance.now() - startedAt;
      const ticksDue = Math.floor(heldMilliseconds / TICK_EVERY_MILLISECONDS);
      if (ticksDue > ticksGiven) {
        ticksGiven = ticksDue;
        Vibration.vibrate(TICK_VIBRATION_MILLISECONDS);
      }
      if (heldMilliseconds >= HOLD_MILLISECONDS) {
        stopHold();
        setHeldFraction(1);
        void raise(heldMilliseconds);
      } else {
        setHeldFraction(heldMilliseconds / HOLD_MILLISECONDS);
      }
    }, FRAME_MILLISECONDS);
  }

  function handlePressOut() {
    if (holdTimer.current !== null) {
      // Let go before two seconds: nothing is sent.
      stopHold();
      setHeldFraction(0);
    }
  }

  const numbers = [
    { label: copy.sos.police, phone: EMERGENCY_NUMBER },
    { label: copy.sos.fire, phone: EMERGENCY_NUMBER },
    ...(officePhone === null
      ? []
      : [{ label: copy.sos.office(officePhone), phone: officePhone }]),
  ];
  const ringDiameter = guardDarkSizes.sosButton + RING_STROKE * 4;

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={leave}
        title={copy.sos.title}
      />
      <AppText tone="secondary">{copy.sos.body(gate?.name ?? "")}</AppText>

      <View style={styles.group}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.sos.typeLabel}
        </AppText>
        <RadioTileGrid
          accessibilityLabel={copy.sos.typeLabel}
          columns={2}
          tone="red"
          options={SOS_TYPES.map((sosType) => ({
            value: sosType,
            label: copy.sos.types[sosType],
          }))}
          value={type}
          onChangeValue={setType}
        />
      </View>

      <View style={styles.holdArea}>
        <RingProgress
          fraction={heldFraction}
          diameter={ringDiameter}
          strokeWidth={RING_STROKE}
          tone="check"
          accessibilityLabel={copy.sos.holdLabel}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.sos.holdLabel}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={[
              styles.holdButton,
              {
                width: guardDarkSizes.sosButton,
                height: guardDarkSizes.sosButton,
                borderRadius: guardDarkSizes.sosButton / 2,
                backgroundColor: guardDarkColors.danger.solid,
              },
            ]}
          >
            <Icon
              name="warning"
              size={40}
              color={guardDarkColors.text.primary}
            />
            <AppText variant="section">{copy.sos.holdToSend}</AppText>
            <AppText variant="label" weight="medium">
              {copy.sos.twoSeconds}
            </AppText>
          </Pressable>
        </RingProgress>
        {hasFailed ? (
          <AppText tone="deny" align="center" accessibilityRole="alert">
            {copy.sos.saveFailed}
          </AppText>
        ) : null}
      </View>

      <View style={styles.numbers}>
        {numbers.map((number) => (
          <Pressable
            key={number.label}
            accessibilityRole="button"
            accessibilityLabel={number.label}
            hitSlop={8}
            onPress={() => void openDialler(number.phone)}
            style={styles.number}
          >
            <AppText variant="bodySmall" tone="secondary" weight="semiBold">
              {number.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  group: { gap: 10 },
  holdArea: { alignItems: "center", gap: 12, paddingVertical: 12 },
  holdButton: { alignItems: "center", justifyContent: "center", gap: 4 },
  numbers: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 16,
    rowGap: 4,
  },
  number: { minHeight: 36, justifyContent: "center" },
});
