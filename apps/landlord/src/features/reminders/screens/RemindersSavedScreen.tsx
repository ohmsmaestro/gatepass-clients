// 127 · Schedule saved (RemindersSaved.dc.html)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";
import {
  savedBeforeDueSummary,
  savedChannelsSummary,
} from "../model/reminderSchedule";

/**
 * Entered with `replace` after the schedule was saved; there is no way
 * back to the switches. It renders from the saved settings alone. "Done"
 * leaves for the dashboard (111).
 */
export function RemindersSavedScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"RemindersSaved">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const lateEveryDays = route.params?.lateEveryDays ?? null;
  const landlordSummaryAfterDays =
    route.params?.landlordSummaryAfterDays ?? null;

  return (
    <ResultScreen
      iconName="bell"
      heading={copy.s127.heading}
      body={
        landlordSummaryAfterDays === null
          ? copy.s127.bodyWithoutSummary
          : copy.s127.body(landlordSummaryAfterDays)
      }
      summaryRows={[
        {
          label: copy.s127.beforeDue,
          value: savedBeforeDueSummary(
            route.params?.daysBefore ?? [],
            route.params?.onDueDate ?? false,
          ),
        },
        {
          label: copy.s127.whenLate,
          value:
            lateEveryDays === null
              ? copy.s127.whenLateNone
              : copy.s127.whenLateEvery(lateEveryDays),
        },
        {
          label: copy.s127.channels,
          value: savedChannelsSummary(route.params?.channels ?? []),
        },
      ]}
      primaryAction={{
        label: copy.s127.done,
        onPress: destinations.leaveToDashboard,
      }}
    />
  );
}
