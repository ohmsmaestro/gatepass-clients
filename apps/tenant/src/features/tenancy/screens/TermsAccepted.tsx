// 33 · Terms accepted (TermsAccepted.dc.html)
import { formatDate, formatNaira } from "@gatepass/core";
import { type KeyValueRow, ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useCan } from "../../../lib/access";
import { useTenancy } from "../hooks/useTenancy";
import { perPeriodWords, rentPerPeriod } from "../model/tenancyView";

/**
 * Result after "Accept" on 32, and (amber, not designed) after a
 * counter-offer is sent. The swipe and the Android back button are off:
 * the answer is final, and "View tenancy" is the way on.
 */
export function TermsAccepted() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"TermsAccepted">();
  const canPay = useCan("payments.make");
  const tenancy = useTenancy().data;
  const acceptedCopy = copy.tenancy.termsAccepted;
  const isCounter = route.params?.variant === "counterSent";
  const rentKobo = route.params?.rentKobo;
  const frequency = route.params?.frequency ?? "YEARLY";
  const effectiveFrom = route.params?.effectiveFrom;
  const landlordName = route.params?.landlordName ?? tenancy?.landlord.name;
  const rentYear = effectiveFrom?.slice(0, 4);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  function viewTenancy() {
    // The tenancy card lives in the Me tab; the result leaves the stack.
    navigation.popToTop();
    navigation.navigate("MainTabs", {
      screen: "MeStack",
      params: { screen: "Tenancy", initial: false },
    });
  }

  if (isCounter) {
    const counterRows: KeyValueRow[] = [
      ...(rentKobo === undefined
        ? []
        : [
            {
              label: acceptedCopy.youSuggested,
              value: rentPerPeriod(rentKobo, frequency),
              isNumeric: true,
            },
          ]),
      { label: acceptedCopy.status, value: acceptedCopy.waitingForLandlord },
    ];
    return (
      <ResultScreen
        scheme="light"
        tone="check"
        iconName="document"
        heading={acceptedCopy.counterHeading}
        body={
          rentKobo !== undefined && landlordName
            ? acceptedCopy.counterBody(
                landlordName,
                formatNaira(rentKobo),
                perPeriodWords(frequency),
              )
            : acceptedCopy.counterBodyFallback
        }
        summaryRows={counterRows}
        primaryAction={{ label: acceptedCopy.viewTenancy, onPress: viewTenancy }}
      />
    );
  }

  const acceptedRows: KeyValueRow[] = [
    ...(rentKobo === undefined
      ? []
      : [
          {
            label: effectiveFrom
              ? acceptedCopy.rentFrom(formatDate(effectiveFrom))
              : acceptedCopy.rentFromFallback,
            value: rentPerPeriod(rentKobo, frequency),
            isNumeric: true,
          },
        ]),
    {
      label: acceptedCopy.signedBy,
      value: landlordName
        ? acceptedCopy.signedByValue(landlordName)
        : acceptedCopy.signedByFallback,
    },
  ];
  // "Pay rent now" is offered once the platform has set a due date for the new terms.
  const isPayable = canPay && Boolean(tenancy?.nextDueOn);
  return (
    <ResultScreen
      iconName="document"
      heading={acceptedCopy.heading}
      body={
        rentKobo !== undefined && rentYear && landlordName
          ? acceptedCopy.body(formatNaira(rentKobo), rentYear, landlordName)
          : acceptedCopy.bodyFallback
      }
      summaryRows={acceptedRows}
      primaryAction={{ label: acceptedCopy.viewTenancy, onPress: viewTenancy }}
      secondaryAction={
        isPayable
          ? {
              label: rentYear
                ? acceptedCopy.payRentNow(rentYear)
                : acceptedCopy.payRentNowFallback,
              onPress: () => navigation.replace("PayRent"),
            }
          : undefined
      }
    />
  );
}
