// 69 · Ready (GuardPinSet.dc.html)
import {
  AppText,
  Button,
  Icon,
  KeyValueCard,
  Screen,
} from "@gatepass/mobile-ui";
import { formatTimeRange } from "@gatepass/core";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { useDeviceStore } from "../../../state/deviceStore";
import { BadgeCircle } from "../../../ui/BadgeCircle";

const BADGE_DIAMETER = 92;
const CHECK_ICON_SIZE = 44;

/**
 * Confirms that the guard has a PIN and shows the roster assignment from
 * the answer of `POST /guard/guards/setup`. The supervisor's phone is shown
 * exactly as the platform masked it.
 */
export function GuardPinSet() {
  const navigation = useNavigation<GuardStackNavigation>();
  const { setup } = useRoute<GuardRouteProp<"GuardPinSet">>().params;
  const estate = useDeviceStore((device) => device.estate);
  const gate = useDeviceStore((device) => device.gate);
  useHardwareBack(() => goToSignIn(navigation));

  const isPostThisGate = gate !== null && setup.post.gateId === gate.id;
  const nextShift = setup.shifts[0];

  const assignmentRows = [
    ...(estate
      ? [
          {
            label: copy.pinSet.estateLabel,
            value: copy.common.estateWithArea(estate.name, estate.area),
          },
        ]
      : []),
    {
      label: copy.pinSet.postLabel,
      value: copy.common.gateWithDescriptor(
        setup.post.gateName,
        isPostThisGate ? gate.descriptor : null,
      ),
    },
    {
      label: copy.pinSet.shiftsLabel,
      value: nextShift
        ? copy.pinSet.shiftValue(
            nextShift.templateName ?? null,
            formatTimeRange(nextShift.startsAt, nextShift.endsAt),
          )
        : copy.pinSet.notRostered,
    },
    {
      label: copy.pinSet.supervisorLabel,
      value: copy.pinSet.supervisorValue(
        setup.supervisor.name,
        setup.supervisor.phoneMasked,
      ),
    },
  ];

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.result}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="green" isAnimated>
          <Icon
            name="check"
            size={CHECK_ICON_SIZE}
            color={guardDarkColors.text.onBrand}
            strokeWidth={2.6}
          />
        </BadgeCircle>
        <AppText variant="flowHeading" align="center">
          {copy.pinSet.heading}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.pinSet.body(setup.guard.firstName, setup.post.gateName)}
        </AppText>
      </View>
      <KeyValueCard rows={assignmentRows} />
      <View style={styles.spacer} />
      <Button
        label={copy.pinSet.goToSignIn}
        onPress={() => goToSignIn(navigation)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 40, paddingBottom: 28 },
  result: { alignItems: "center", gap: 14 },
  spacer: { flex: 1, minHeight: 16 },
});
