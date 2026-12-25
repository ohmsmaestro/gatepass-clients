// Not designed · Guard setup code, built from the field pattern of
// 67 · Set up gate phone (GuardActivate.dc.html) (GRD-129).
import type { Schema } from "@gatepass/api-client";
import { AppText, Button, Screen, StatusPill } from "@gatepass/mobile-ui";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import {
  formatPrefixedCode,
  isPrefixedCodeComplete,
} from "../../../domain/codes/setupCodes";
import { copy } from "../../../i18n/en";
import { toAppError } from "../../../lib/errors";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { CodeField, type CodeFieldTone } from "../../../ui/CodeField";
import { GuardIcon } from "../../../ui/GuardIcon";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { useSetupCodeLookup } from "../hooks/useSetupCodeLookup";
import { setupCodeErrorMessage } from "../model/codeMessages";

/** `CHK-4821` */
const FORMATTED_CODE_LENGTH = 8;

/**
 * Identifies the guard who is about to create a first PIN: the estate
 * office texts each new guard a `CHK-` code. Online only.
 *
 * Back leads to the sign-in screen: straight after linking that ends the
 * setup, because the guard holding the phone may not have a code yet.
 */
/** "Musa Abubakar": the platform's spelling, else first and last name. */
function guardFullName(guard: Schema<"GuardSetupLookupResponse">): string {
  return (
    guard.guardName ??
    [guard.guardFirstName, guard.guardLastName].filter(Boolean).join(" ")
  );
}

export function GuardSetupCode() {
  const navigation = useNavigation<GuardStackNavigation>();
  const [setupCode, setSetupCode] = useState("");
  const lookup = useSetupCodeLookup(setupCode);

  const isCodeComplete = isPrefixedCodeComplete("CHK", setupCode);
  const foundGuard = isCodeComplete && lookup.isSuccess ? lookup.data : null;

  let fieldTone: CodeFieldTone = "neutral";
  let fieldMessage: string | undefined;
  if (isCodeComplete && lookup.isError) {
    fieldTone = "error";
    fieldMessage = setupCodeErrorMessage(toAppError(lookup.error));
  } else if (isCodeComplete && lookup.isFetching) {
    fieldMessage = copy.setupCode.checking;
  } else if (foundGuard) {
    fieldTone = "valid";
  }

  function handleBackPress() {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      goToSignIn(navigation);
    }
  }
  useHardwareBack(handleBackPress);

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={handleBackPress}
      />
      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.setupCode.heading}</AppText>
        <AppText tone="secondary">{copy.setupCode.body}</AppText>
      </View>

      <CodeField
        label={copy.setupCode.fieldLabel}
        value={setupCode}
        onChangeText={(enteredText) =>
          setSetupCode(formatPrefixedCode("CHK", enteredText))
        }
        maximumLength={FORMATTED_CODE_LENGTH}
        tone={fieldTone}
        message={fieldMessage}
        shouldFocusOnMount
      />

      {foundGuard ? (
        <ListCard>
          <IconRow
            icon={<GuardIcon name="person" color={iconRowToneColor("green")} />}
            title={guardFullName(foundGuard)}
            subtitle={copy.setupCode.addedBy(foundGuard.addedBy)}
            trailing={<StatusPill tone="allow" label={copy.common.found} />}
          />
        </ListCard>
      ) : null}

      <View style={styles.spacer} />
      <Button
        label={copy.common.continueLabel}
        disabled={foundGuard === null}
        onPress={() => {
          if (foundGuard) {
            navigation.navigate("GuardWelcome", {
              mode: "setup",
              setupCode,
              guardFirstName: foundGuard.guardFirstName,
              guardName: guardFullName(foundGuard),
              addedBy: foundGuard.addedBy,
            });
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 28 },
  heading: { gap: 10 },
  spacer: { flex: 1, minHeight: 16 },
});
