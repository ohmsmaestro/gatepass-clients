// Not designed · ConfirmDialog: a question with two answers, on the shared
// sheet ("Cancel this request?" on 84, the cancel of 93).
import { AppText, BottomSheetPanel, Button } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { finishSheet } from "../../../lib/sheetResults";

/**
 * Asks before something that cannot be taken back. Closing the sheet any
 * other way than with the confirming button answers "no".
 */
export function ConfirmDialog() {
  const navigation = useNavigation<GuardStackNavigation>();
  const question = useRoute<GuardRouteProp<"ConfirmDialog">>().params;
  const sheetKey = question?.sheetKey;

  // Closed by a gesture or by the system: the screen that opened it is told.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", () =>
        finishSheet(sheetKey, false),
      ),
    [navigation, sheetKey],
  );

  useEffect(() => {
    if (question === undefined) {
      navigation.goBack();
    }
  }, [question, navigation]);

  if (question === undefined) {
    return null;
  }

  function answer(isConfirmed: boolean) {
    finishSheet(sheetKey, isConfirmed);
    navigation.goBack();
  }

  return (
    <BottomSheetPanel title={question.title} onClose={() => answer(false)}>
      <View style={styles.content}>
        {question.body ? (
          <AppText tone="secondary">{question.body}</AppText>
        ) : null}
        <Button
          variant={question.isDestructive ? "destructive" : "primary"}
          label={question.confirmLabel}
          onPress={() => answer(true)}
        />
        <Button
          variant="secondary"
          label={question.cancelLabel}
          onPress={() => answer(false)}
          style={{ backgroundColor: guardDarkColors.background.cardAlternate }}
        />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 8 },
});
