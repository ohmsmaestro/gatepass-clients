// 10 · Welcome and sign in (Onboarding.dc.html), step 0: welcome
import { useDevicePreferencesStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BrandMark,
  Button,
  Screen,
  TextLink,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { environment } from "../../../app/env";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { openInstalledApp } from "../../../lib/externalLinks";
import { WelcomeHero } from "../components/WelcomeHero";

export function Welcome() {
  const navigation = useTenantNavigation();
  const [isGuardAppMissing, setIsGuardAppMissing] = useState(false);

  /** The welcome is shown once per phone; later launches start at Sign in. */
  function leaveWelcome() {
    void useDevicePreferencesStore.getState().update({ firstLaunchDone: true });
  }

  async function handleGateModePress() {
    // Gate mode is the separate guard app (ADR-01).
    const wasOpened = await openInstalledApp(environment.guardAppUrl);
    setIsGuardAppMissing(!wasOpened);
  }

  return (
    <Screen scheme="brand" margin="flow">
      <View style={styles.content}>
        <WelcomeHero />
        <BrandMark wordmark={copy.common.wordmark} tone="lime" />
        <View style={styles.heading}>
          <AppText variant="largeTitle">
            {copy.welcome.headingStart}
            <AppText variant="largeTitle" tone="accent">
              {copy.welcome.headingEmphasis}
            </AppText>
          </AppText>
          <AppText tone="secondary">{copy.welcome.body}</AppText>
        </View>
        {isGuardAppMissing ? (
          <Banner tone="neutral" message={copy.welcome.guardAppMissing} />
        ) : null}
      </View>
      <View style={styles.actions}>
        <Button
          label={copy.welcome.haveInvite}
          onPress={() => {
            leaveWelcome();
            navigation.navigate("JoinInvite");
          }}
        />
        <View style={styles.footerLinks}>
          <TextLink
            leadingText={copy.welcome.haveAccount}
            label={copy.welcome.signIn}
            onPress={() => {
              leaveWelcome();
              navigation.navigate("SignIn");
            }}
          />
          <TextLink
            leadingText={copy.welcome.guard}
            label={copy.welcome.gateMode}
            onPress={() => void handleGateModePress()}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: 20 },
  heading: { gap: 10 },
  actions: { gap: 8, paddingTop: 16 },
  footerLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 16,
  },
});
