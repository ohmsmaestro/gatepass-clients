// 06 · Password reset (ResetSuccess.dc.html)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";

/** The user is not signed in by the reset; the only way on is "Sign in". */
export function ResetSuccess() {
  const navigation = useTenantNavigation();
  return (
    <ResultScreen
      iconName="lock"
      heading={copy.resetSuccess.heading}
      body={copy.resetSuccess.body}
      primaryAction={{
        label: copy.resetSuccess.signIn,
        onPress: () => navigation.popTo("SignIn"),
      }}
    />
  );
}
