// Not designed · First sync, built from the layout of
// 69 · Ready (GuardPinSet.dc.html) (GRD-131).
import { AppText, Button, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import { guardRepository } from "../../../data/repositories/guardRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { syncGuardDirectory } from "../../../services/sync/guardDirectorySync";
import { requestSync } from "../../../services/sync/syncEngine";
import { BadgeCircle } from "../../../ui/BadgeCircle";

const BADGE_DIAMETER = 92;

/**
 * Blocks until the first sync after linking has finished, then opens the
 * setup-code step when a guard still has no PIN, or the sign-in screen.
 *
 * Two downloads: the guard list (the picker, the roster and the PIN
 * verifiers), then the first full pull of the gate cache by the sync engine.
 */
export function FirstSync() {
  const navigation = useNavigation<GuardStackNavigation>();
  const [hasFailed, setHasFailed] = useState(false);
  useHardwareBack();

  const runFirstSync = useCallback(async () => {
    setHasFailed(false);
    const syncResult = await syncGuardDirectory();
    if (syncResult !== "synced") {
      setHasFailed(true);
      return;
    }
    // The passes, keys, units and rules: the gate must not open without them.
    if ((await requestSync("bootstrap")) !== "synced") {
      setHasFailed(true);
      return;
    }
    const isAnyPinMissing = guardRepository
      .list()
      .some((guard) => guard.isActive && !guard.hasPin);
    if (isAnyPinMissing) {
      navigation.replace("GuardSetupCode");
    } else {
      goToSignIn(navigation);
    }
  }, [navigation]);

  useEffect(() => {
    void runFirstSync();
  }, [runFirstSync]);

  return (
    <Screen isScrollable={false} contentStyle={styles.content}>
      <View style={styles.centre}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="grey">
          {hasFailed ? null : (
            <ActivityIndicator
              size="large"
              color={guardDarkColors.brand.green}
            />
          )}
        </BadgeCircle>
        <AppText variant="flowHeading" align="center">
          {copy.firstSync.heading}
        </AppText>
        <AppText
          tone={hasFailed ? "check" : "secondary"}
          align="center"
          accessibilityLiveRegion="polite"
        >
          {hasFailed ? copy.firstSync.failed : copy.firstSync.body}
        </AppText>
      </View>
      {hasFailed ? (
        <Button
          label={copy.common.tryAgain}
          onPress={() => void runFirstSync()}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 28 },
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
});
