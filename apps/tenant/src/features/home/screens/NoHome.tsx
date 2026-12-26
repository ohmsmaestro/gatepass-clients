// NoHome · No home left (not designed; PRD section 21.3)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useHomeAccessStore } from "../../../app/homeAccess";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useSignOut } from "../../auth/shared";

/**
 * Shown instead of the main app when the signed-in account has no home:
 * the last household membership was removed or the tenancy ended (TEN-107).
 * "Join another home" opens the invite-code screen (07); the root goes
 * back to the main app as soon as the account has a home again.
 */
export function NoHome() {
  const navigation = useTenantNavigation();
  const signOut = useSignOut();
  const lostUnitLabel = useHomeAccessStore(
    (homeAccess) => homeAccess.lostUnitLabel,
  );

  return (
    <ResultScreen
      scheme="light"
      tone="check"
      iconName="home"
      heading={
        lostUnitLabel === null
          ? copy.foundation.noHome.titleNoUnit
          : copy.foundation.noHome.title(lostUnitLabel)
      }
      body={copy.foundation.noHome.body}
      primaryAction={{
        label: copy.foundation.noHome.joinAnotherHome,
        onPress: () => navigation.navigate("JoinInvite"),
      }}
      secondaryAction={{
        label: copy.foundation.noHome.signOut,
        onPress: () => {
          if (!signOut.isPending) {
            signOut.mutate(undefined);
          }
        },
      }}
    />
  );
}
