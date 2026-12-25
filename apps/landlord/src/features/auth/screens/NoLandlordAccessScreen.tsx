// Not designed · No landlord account: a signed-in account that has no
// landlord or caretaker membership (TICKETS LND-121).
import { AppText, Banner, Button, Screen } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { useResidentApp } from "../hooks/useResidentApp";
import { useSignOut } from "../hooks/useSignOut";

/**
 * Reached when a restored session has lost its landlord membership (a
 * sign-in without one is stopped on 100). The account is real, so nothing
 * here says otherwise; the ways on are the resident app, or signing out to
 * accept an invite from the sign-in screen.
 */
export function NoLandlordAccessScreen() {
  const residentApp = useResidentApp();
  const signOut = useSignOut();

  return (
    <Screen
      margin="flow"
      footer={
        <View style={styles.actions}>
          <Button
            label={copy.noAccess.resident}
            disabled={signOut.isPending}
            onPress={() => void residentApp.open()}
          />
          <Button
            label={copy.common.signOut}
            variant="secondary"
            isLoading={signOut.isPending}
            onPress={() => signOut.mutate(undefined)}
          />
        </View>
      }
    >
      <View style={styles.content}>
        <AppText variant="flowHeading">{copy.noAccess.heading}</AppText>
        <AppText tone="secondary">{copy.noAccess.body}</AppText>
        {residentApp.isMissing ? (
          <Banner tone="neutral" message={copy.noAccess.residentAppMissing} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingTop: 40 },
  actions: { gap: 12 },
});
