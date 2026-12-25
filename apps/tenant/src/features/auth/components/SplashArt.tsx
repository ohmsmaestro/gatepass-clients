import {
  AppText,
  ConcentricRings,
  LogoTile,
  Screen,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

/**
 * The brand artwork of 01 · Splash (Splash.dc.html): night-green background,
 * concentric rings, the lime logo tile, the wordmark and the tagline. Also
 * used as the privacy cover in the app switcher.
 */
export function SplashArt() {
  return (
    <Screen scheme="brand" margin="flow" isScrollable={false}>
      <ConcentricRings />
      <View style={styles.centre}>
        <LogoTile dimension="large" />
        <AppText variant="largeTitle" weight="extraBold" align="center">
          {copy.common.wordmark}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.splash.tagline}
        </AppText>
      </View>
      <AppText variant="label" tone="placeholder" align="center">
        {copy.splash.footer}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  centre: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
});
