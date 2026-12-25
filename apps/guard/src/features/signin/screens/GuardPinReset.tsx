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
import {
  formatPrefixedCode,
  isPrefixedCodeComplete,
} from "../../../domain/codes/setupCodes";
import { copy } from "../../../i18n/en";
import { toAppError } from "../../../lib/errors";
import { openDialler } from "../../../services/telephony/dial";
import { useDeviceStore } from "../../../state/deviceStore";
import { CodeField } from "../../../ui/CodeField";
import { usePinResetLookup } from "../hooks/usePinResetLookup";

/** `RST-9034` */
const FORMATTED_CODE_LENGTH = 8;

/**
 * "Forgot PIN": the security lead resets the PIN in the console and the
 * guard receives an `RST-` code by text. A complete code is looked up (`POST
 * /guard/guards/pin-reset/lookup`): a code that is wrong, expired or another
 * guard's is refused here, and a good one opens the 68 layout for the new
 * PIN with the guard's name from the platform. The sheet opens again with
 * the error if the code is refused when the PIN is saved. Online only.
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

  const lookup = usePinResetLookup(resetCode);

  const isCodeComplete = isPrefixedCodeComplete("RST", resetCode);
  const foundGuard = isCodeComplete && lookup.isSuccess ? lookup.data : null;
  // A code that belongs to another guard is as wrong as an unknown one.
  const isCodeForThisGuard =
    foundGuard !== null && foundGuard.guardId === guardId;
  const lookupError =
    isCodeComplete && lookup.isError ? toAppError(lookup.error) : null;
  const isShowingRejection =
    (Boolean(hasRejectedCode) && !hasEdited) ||
    (foundGuard !== null && !isCodeForThisGuard) ||
    (lookupError !== null && !lookupError.isNetworkError);

  function handleContinuePress() {
    if (foundGuard === null || !isCodeForThisGuard) {
      return;
    }
    navigation.replace("GuardWelcome", {
      mode: "reset",
      resetCode,
      guardId,
      guardFirstName: foundGuard.guardFirstName,
      guardName: foundGuard.guardName,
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
          tone={
            isShowingRejection
              ? "error"
              : isCodeForThisGuard
                ? "valid"
                : "neutral"
          }
          message={
            isShowingRejection
              ? copy.pinReset.invalidOrExpired
              : isOffline || lookupError?.isNetworkError
                ? copy.pinReset.offline
                : isCodeComplete && lookup.isFetching
                  ? copy.setupCode.checking
                  : callMessage
          }
        />
        <Button
          label={copy.common.continueLabel}
          disabled={!isCodeForThisGuard || isOffline}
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
