// 102 · Landlord password reset (LandlordResetDone.dc.html)
import { formatDayDateAndTime, formatRelativeDayAndTime } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useState } from "react";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

const PAYOUT_HOLD_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * The user is not signed in by the reset; the only way on is "Sign in".
 * The reset answers `204` with no body, so both times come from the phone's
 * clock at the moment of that answer, plus the fixed 24-hour payout hold.
 */
export function ResetPasswordDoneScreen() {
  useLockedSuccessScreen();
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"ResetPasswordDone">();
  // In design preview the route can be opened bare: "now" stands in.
  const [changedAt] = useState(() => {
    const changedTime = new Date(route.params?.changedAt ?? Date.now());
    return Number.isNaN(changedTime.getTime()) ? new Date() : changedTime;
  });
  const payoutsResumeAt = new Date(
    changedAt.getTime() + PAYOUT_HOLD_MILLISECONDS,
  );

  return (
    <ResultScreen
      iconName="lock"
      heading={copy.s102.heading}
      body={copy.s102.body}
      summaryRows={[
        {
          label: copy.s102.changed,
          value: formatRelativeDayAndTime(changedAt),
        },
        {
          label: copy.s102.payoutsResume,
          value: formatDayDateAndTime(payoutsResumeAt),
        },
      ]}
      primaryAction={{
        label: copy.s102.signIn,
        onPress: () => navigation.popTo("SignIn"),
      }}
    />
  );
}
