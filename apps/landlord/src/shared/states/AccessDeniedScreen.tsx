import { EmptyState, HeaderBar, Screen } from "@gatepass/mobile-ui";
import { useNavigation } from "@react-navigation/native";
import { copy } from "../copy/en";

/**
 * Shown in place of a screen the signed-in role may not open, also when it
 * was reached by a link or a push (TICKETS LND-114).
 */
export function AccessDeniedScreen() {
  const navigation = useNavigation();
  return (
    <Screen>
      <HeaderBar
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <EmptyState icon="lock" title={copy.states.accessDenied} />
    </Screen>
  );
}
