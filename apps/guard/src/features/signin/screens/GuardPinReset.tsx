// Not designed · Forgot PIN reset-code sheet, built from the field of
// 67 · Set up gate phone (GuardActivate.dc.html) in a sheet (GRD-134).
import { AppText, BottomSheetPanel, Button } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { guardRepository } from "../../../data/repositories/guardRepository";
import {
  formatPrefixedCode,
  isPrefixedCodeComplete,
} from "../../../domain/codes/setupCodes";
import { copy } from "../../../i18n/en";
import { openDialler } from "../../../services/telephony/dial";
import { useDeviceStore } from "../../../state/deviceStore";
import { CodeField } from "../../../ui/CodeField";

/** `RST-9034` */
const FORMATTED_CODE_LENGTH = 8;

/**
 * "Forgot PIN": the security lead resets the PIN in the console and the
 * guard receives an `RST-` code by text. A complete code opens the 68 layout
 * for the new PIN. The contract has no look-up for reset codes, so a wrong
 * code is only found out when the new PIN is saved; the sheet then opens
 * again with the error. Online only.
 */
export function GuardPinReset() {
  const navigation = useNavigation<GuardStackNavigation>();
  const { guardId, hasRejectedCode } =
    useRoute<GuardRouteProp<"GuardPinReset">>().params;
  const officePhone = useDeviceStore(
    (device) => device.estate?.officePhone ?? null,
  );
  const isOffline = useDeviceStore(
    (device) => device.connectivity === "offline",
  );
  const [resetCode, setResetCode] = useState("");
  const [hasEdited, setHasEdited] = useState(false);
  const [callMessage, setCallMessage] = useState<string | undefined>(undefined);

  const isCodeComplete = isPrefixedCodeComplete("RST", resetCode);
  const isShowingRejection = Boolean(hasRejectedCode) && !hasEdited;

  function handleContinuePress() {
    const guard = guardRepository.byId(guardId);
    navigation.replace("GuardWelcome", {
      mode: "reset",
      resetCode,
      guardId,
      guardFirstName: guard?.firstName ?? "",
    });
  }

  async function handleCallPress() {
    const hasOpened = officePhone !== null && (await openDialler(officePhone));
    setCallMessage(hasOpened ? undefined : copy.common.cannotOpenDialler);
  }

  return (
    <BottomSheetPanel title={copy.pinReset.title} onClose={navigation.goBack}>
      <View style={styles.content}>
        <AppText tone="secondary">{copy.pinReset.body}</AppText>
        <CodeField
          label={copy.pinReset.fieldLabel}
          value={resetCode}
          onChangeText={(enteredText) => {
            setHasEdited(true);
            setResetCode(formatPrefixedCode("RST", enteredText));
          }}
          maximumLength={FORMATTED_CODE_LENGTH}
          tone={isShowingRejection ? "error" : "neutral"}
          message={
            isShowingRejection
              ? copy.pinReset.invalidOrExpired
              : isOffline
                ? copy.pinReset.offline
                : callMessage
          }
        />
        <Button
          label={copy.common.continueLabel}
          disabled={!isCodeComplete || isOffline}
          onPress={handleContinuePress}
        />
        <Button
          variant="secondary"
          label={copy.common.callEstateOffice}
          onPress={() => void handleCallPress()}
          style={{ backgroundColor: guardDarkColors.background.cardAlternate }}
        />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
});
