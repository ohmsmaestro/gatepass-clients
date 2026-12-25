// 67 · Set up gate phone (GuardActivate.dc.html)
import {
  AppText,
  Banner,
  Button,
  Screen,
  StatusPill,
} from "@gatepass/mobile-ui";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { goToFirstSync } from "../../../app/navigation/transitions";
import {
  formatEnrolmentCode,
  isEnrolmentCodeComplete,
} from "../../../domain/codes/setupCodes";
import { copy } from "../../../i18n/en";
import { toAppError } from "../../../lib/errors";
import { isPhoneSupported } from "../../../services/enrolment/enrolDevice";
import { useDeviceStore } from "../../../state/deviceStore";
import { BrandRow } from "../../../ui/BrandRow";
import { CodeField, type CodeFieldTone } from "../../../ui/CodeField";
import { GuardIcon } from "../../../ui/GuardIcon";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { useEnrolDevice } from "../hooks/useEnrolDevice";
import { useEnrolmentLookup } from "../hooks/useEnrolmentLookup";
import { enrolmentErrorMessage } from "../model/codeMessages";

/** `PLM-G1-7QK`: eight characters and two dashes. */
const FORMATTED_CODE_LENGTH = 10;

/**
 * One-time device enrolment: a code from the estate office links this phone
 * to one gate. Online only. The code is looked up as soon as it is complete
 * and "Link this phone" stays off until the gate is found.
 *
 * Opened again from 70 ("Set up a new phone") on a phone that is already
 * linked: nothing is erased until a new code has been accepted.
 */
export function GuardActivate() {
  const navigation = useNavigation<GuardStackNavigation>();
  const linkedGate = useDeviceStore((device) =>
    device.status === "enrolled" ? device.gate : null,
  );
  const wasRevoked = useDeviceStore((device) => device.wasRevoked);
  const [enrolmentCode, setEnrolmentCode] = useState("");
  const lookup = useEnrolmentLookup(enrolmentCode);
  const enrolment = useEnrolDevice();
  const isSupported = isPhoneSupported();

  const isCodeComplete = isEnrolmentCodeComplete(enrolmentCode);
  const foundGate = isCodeComplete && lookup.isSuccess ? lookup.data : null;
  const enrolmentError = enrolment.isError ? toAppError(enrolment.error) : null;
  const lookupError =
    isCodeComplete && lookup.isError ? toAppError(lookup.error) : null;
  const shownError = enrolmentError ?? lookupError;

  let fieldTone: CodeFieldTone = "neutral";
  let fieldMessage: string | undefined;
  if (shownError) {
    fieldTone = "error";
    fieldMessage = enrolmentErrorMessage(shownError);
  } else if (isCodeComplete && lookup.isFetching) {
    fieldMessage = copy.activate.checking;
  } else if (foundGate) {
    fieldTone = "valid";
  }

  function handleCodeChange(enteredText: string) {
    enrolment.reset();
    setEnrolmentCode(formatEnrolmentCode(enteredText));
  }

  function handleLinkPress() {
    enrolment.mutate(enrolmentCode, {
      onSuccess: () => goToFirstSync(navigation),
    });
  }

  return (
    <Screen contentStyle={styles.content}>
      {linkedGate ? (
        <ScreenHeader
          backLabel={copy.common.back}
          onBackPress={navigation.goBack}
        />
      ) : null}
      <BrandRow wordmark={copy.common.wordmark} />
      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.activate.heading}</AppText>
        <AppText tone="secondary">{copy.activate.body}</AppText>
      </View>

      {!isSupported ? (
        <Banner
          tone="deny"
          announce="alert"
          message={copy.activate.unsupportedPhone}
        />
      ) : null}
      {wasRevoked ? (
        <Banner tone="check" announce="alert" message={copy.activate.revoked} />
      ) : null}
      {linkedGate ? (
        <Banner
          tone="check"
          message={copy.activate.alreadyLinked(linkedGate.name)}
        />
      ) : null}

      <CodeField
        label={copy.activate.fieldLabel}
        value={enrolmentCode}
        onChangeText={handleCodeChange}
        maximumLength={FORMATTED_CODE_LENGTH}
        tone={fieldTone}
        message={fieldMessage}
        isEditable={isSupported && !enrolment.isPending}
      />

      {foundGate ? (
        <ListCard>
          <IconRow
            icon={
              <GuardIcon name="building" color={iconRowToneColor("green")} />
            }
            title={copy.common.estateWithArea(
              foundGate.estateName,
              foundGate.estateArea,
            )}
            subtitle={copy.common.gateWithDescriptor(
              foundGate.gateName,
              foundGate.gateDescriptor ?? null,
            )}
            trailing={<StatusPill tone="allow" label={copy.common.found} />}
          />
        </ListCard>
      ) : null}

      <View style={styles.spacer} />
      <AppText variant="label" weight="medium" tone="secondary" align="center">
        {copy.activate.helper}
      </AppText>
      <Button
        label={copy.activate.linkButton}
        onPress={handleLinkPress}
        disabled={!isSupported || foundGate === null}
        isLoading={enrolment.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 24, paddingBottom: 28 },
  heading: { gap: 10, marginTop: 12 },
  spacer: { flex: 1, minHeight: 16 },
});
