// 14 · Tenancy linked (TenancyLinked.dc.html)
import { formatDate } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { type KeyValueRow, ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { useOnboardingProgress } from "../../../app/onboardingProgress";
import { copy } from "../../../copy/en";
import { unitAndEstate } from "../model/tenancyTerms";

/** There is no way back from here: the tenancy is confirmed. */
export function TenancyLinked() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"TenancyLinked">();
  const isOnboarding = useSessionStore(
    (session) => session.status === "onboarding",
  );
  const { finishOnboarding } = useOnboardingProgress();
  // Optional chaining: in design preview the route can be opened bare.
  const unitLabel = route.params?.unitLabel ?? "";
  const landlordName = route.params?.landlordName ?? "";
  const nextDueOn = route.params?.nextDueOn;
  useEffect(() => {
    analytics.track("signup_step_completed", { step: "linked" });
  }, []);

  const summaryRows: KeyValueRow[] = [
    {
      label: copy.tenancyLinked.unit,
      value: unitAndEstate(unitLabel, route.params?.estateName),
    },
    ...(nextDueOn
      ? [
          {
            label: copy.tenancyLinked.nextRentDue,
            value: formatDate(nextDueOn),
          },
        ]
      : []),
    { label: copy.tenancyLinked.landlord, value: landlordName },
  ];

  return (
    <ResultScreen
      iconName="home"
      heading={copy.tenancyLinked.heading(unitLabel)}
      body={copy.tenancyLinked.body(landlordName)}
      summaryRows={summaryRows}
      primaryAction={{
        label: copy.tenancyLinked.makeFirstPass,
        onPress: () => {
          if (isOnboarding) {
            navigation.reset({ index: 0, routes: [{ name: "FirstPass" }] });
          } else {
            // Another home added from the main app: straight to a new pass.
            navigation.popToTop();
            navigation.navigate("NewPass");
          }
        },
      }}
      secondaryAction={{
        label: copy.tenancyLinked.goHome,
        onPress: () => {
          if (isOnboarding) {
            finishOnboarding();
          } else {
            navigation.popToTop();
          }
        },
      }}
    />
  );
}
