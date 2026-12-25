// 59 · Member invited (MemberInvited.dc.html)
import { firstNameOf } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { inviteExpiryText, invitedBody } from "../model/householdView";

/**
 * Result after a household invite was sent: what the person may do and
 * when the invite stops working. The swipe and the Android back button
 * are off; "Back to household" returns to the list with the pending card.
 */
export function MemberInvited() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"MemberInvited">();
  const tenantContext = useTenantContext();
  const { memberName, canCreatePasses, getsGateRequests, expiresAt } =
    route.params;

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  const invitedCopy = copy.household.invited;
  return (
    <ResultScreen
      iconName="people"
      heading={invitedCopy.heading(firstNameOf(memberName))}
      body={invitedBody(tenantContext?.unitLabel ?? "", {
        canCreatePasses,
        getsGateRequests,
      })}
      summaryRows={[
        {
          label: invitedCopy.canCreatePassesLabel,
          value: canCreatePasses ? invitedCopy.yes : invitedCopy.no,
        },
        {
          label: invitedCopy.getsGateRequestsLabel,
          value: getsGateRequests ? invitedCopy.yesIfNoAnswer : invitedCopy.no,
        },
        {
          label: invitedCopy.expiresLabel,
          value: inviteExpiryText(expiresAt, new Date()),
        },
      ]}
      primaryAction={{
        label: invitedCopy.backToHousehold,
        // The form led here; the list is the screen underneath.
        onPress: () => navigation.goBack(),
      }}
    />
  );
}
