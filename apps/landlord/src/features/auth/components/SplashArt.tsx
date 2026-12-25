import { AppText, LogoTile, Screen } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

/**
 * Not designed: the brand mark on the Paper background, shown while the
 * session is restored (SYSTEM_DESIGN 3.1, `Resolving`) and as the privacy
 * cover in the app switcher.
 */
export function SplashArt() {
  return (
    <Screen margin="flow" isScrollable={false}>
      <View style={styles.centre}>
        <LogoTile dimension="large" tone="dark" />
        <AppText variant="largeTitle" weight="extraBold" align="center">
          {copy.common.wordmark}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
});
