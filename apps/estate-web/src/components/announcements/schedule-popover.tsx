/** not designed: the "Schedule" popover of 196 · Announcements (WebAnnouncements.dc.html) */
import { Popover } from "@headlessui/react";
import { ClockIcon } from "@heroicons/react/24/outline";
import {
  addDaysToDayKey,
  dateFromLagosDayAndMinutes,
  formatDayAndDate,
  formatTime,
  todayDayKey,
} from "@gatepass/core";
import { useFormik } from "formik";
import Button, { buttonClassNames } from "@/components/ui/button";
import Input from "@/components/ui/input";
import {
  announcementScheduleSchema,
  minutesOfClockTime,
} from "@/schema/announcement";

interface SchedulePopoverProps {
  /** Nothing can be scheduled while the composer is sending or has nobody to send to. */
  disabled: boolean;
  isScheduling: boolean;
  /** The chosen moment as a timestamp; the composer sends it as `scheduledFor`. */
  onSchedule: (scheduledFor: string) => void;
}

interface ScheduleValues {
  sendOn: string;
  sendAt: string;
}

const DEFAULT_SEND_TIME = "08:00";

/**
 * "Send on" and "At", in estate time. The panel opens above the button,
 * because the button sits at the foot of the composer. Choosing
 * "Schedule" hands the moment to the composer, which checks its own
 * fields and sends the announcement with `scheduledFor`.
 */
const SchedulePopover = ({
  disabled,
  isScheduling,
  onSchedule,
}: SchedulePopoverProps) => {
  const formik = useFormik<ScheduleValues>({
    initialValues: {
      sendOn: addDaysToDayKey(todayDayKey(), 1),
      sendAt: DEFAULT_SEND_TIME,
    },
    validationSchema: announcementScheduleSchema,
    onSubmit: () => undefined,
  });

  async function schedule(closePanel: () => void) {
    const fieldErrors = await formik.validateForm();
    if (Object.keys(fieldErrors).length > 0) {
      void formik.setTouched({ sendOn: true, sendAt: true });
      return;
    }
    const sendTime = dateFromLagosDayAndMinutes(
      formik.values.sendOn,
      minutesOfClockTime(formik.values.sendAt) ?? 0,
    );
    if (sendTime === null) {
      return;
    }
    closePanel();
    onSchedule(sendTime.toISOString());
  }

  const chosenMinutes = minutesOfClockTime(formik.values.sendAt);
  const chosenTime =
    chosenMinutes === null
      ? null
      : dateFromLagosDayAndMinutes(formik.values.sendOn, chosenMinutes);
  // "Schedule for Sat 26 Dec, 8:00 am"
  const scheduleLabel = chosenTime
    ? `Schedule for ${formatDayAndDate(chosenTime)}, ${formatTime(chosenTime)}`
    : "Schedule";

  return (
    <Popover className="relative">
      <Popover.Button
        disabled={disabled}
        className={buttonClassNames("outline", "md")}
      >
        <ClockIcon className="h-4 w-4" aria-hidden="true" />
        Schedule
      </Popover.Button>
      <Popover.Panel className="absolute bottom-full right-0 z-20 mb-2 w-[360px] rounded-md border border-line bg-white p-4 shadow-overlay focus:outline-none">
        {({ close }) => (
          <div className="space-y-3">
            <p className="text-base font-semibold text-content">
              Send it later
            </p>
            <Input
              id="announcement-send-on"
              name="sendOn"
              type="date"
              dimension="md"
              label="Send on"
              isRequired
              min={todayDayKey()}
              value={formik.values.sendOn}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.sendOn ? formik.errors.sendOn : undefined}
            />
            <Input
              id="announcement-send-at"
              name="sendAt"
              type="time"
              dimension="md"
              label="At"
              isRequired
              value={formik.values.sendAt}
              onChange={formik.handleChange}
              onBlur={formik.handleBlur}
              error={formik.touched.sendAt ? formik.errors.sendAt : undefined}
            />
            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" dimension="md" onClick={() => close()}>
                Cancel
              </Button>
              <Button
                variant="primary"
                dimension="md"
                isLoading={isScheduling}
                onClick={() => void schedule(close)}
              >
                {scheduleLabel}
              </Button>
            </div>
          </div>
        )}
      </Popover.Panel>
    </Popover>
  );
};

export default SchedulePopover;
