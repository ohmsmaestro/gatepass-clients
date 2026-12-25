// 54 · Password updated (PasswordChanged.dc.html)
import { formatRelativeDayAndTime } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";

/**
 * Result after the password was changed. The sentence about other phones
 * is left out when "Sign out of other phones" was off, or when there was
 * no other phone. The swipe and the Android back button are off.
 */
export function PasswordChanged() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PasswordChanged">();
  const phoneMasked = useSessionStore((session) => session.user?.phoneMasked);
  const signedOutOthers = route.params?.signedOutOthers ?? false;
  const signedOutCount = route.params?.signedOutCount;
  const changedAt = route.params?.changedAt ?? new Date().toISOString();

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  const resultCopy = copy.security.passwordChanged;
  const smsSentence = phoneMasked
    ? resultCopy.smsSentence(phoneMasked)
    : resultCopy.smsSentenceNoPhone;
  const body =
    signedOutOthers && signedOutCount !== 0
      ? `${resultCopy.signedOutSentence(signedOutCount)} ${smsSentence}`
      : smsSentence;

  return (
    <ResultScreen
      iconName="lock"
      heading={resultCopy.heading}
      body={body}
      summaryRows={[
        {
          label: resultCopy.changedLabel,
          value: formatRelativeDayAndTime(changedAt),
        },
        {
          label: resultCopy.otherPhonesLabel,
          value: signedOutOthers
            ? resultCopy.signedOut
            : resultCopy.stillSignedIn,
        },
      ]}
      primaryAction={{
        label: resultCopy.backToSecurity,
        onPress: () => navigation.popTo("Security"),
      }}
    />
  );
}
