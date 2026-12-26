/** 205 · Settings — Notification preferences (WebNotifPrefs.dc.html): the matrix. */
import type {
  NotificationChannel,
  NotificationPreferenceList,
} from "@/api/interfaces/notification-preferences";
import Checkbox from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import {
  NOTIFICATION_CHANNELS,
  notificationEventLabel,
  notificationEventNote,
} from "@/utils/functions/notification-preferences";

interface NotificationPreferencesTableProps {
  notificationPreferences: NotificationPreferenceList;
  /** The ticks wait while the matrix is being saved. */
  isSaving: boolean;
  onChange: (
    eventType: string,
    channel: NotificationChannel,
    isOn: boolean,
  ) => void;
}

/**
 * Tell me when · In the console · Email · SMS, a tick per cell. A locked
 * row keeps its ticks, muted, and cannot be changed.
 */
const NotificationPreferencesTable = ({
  notificationPreferences,
  isSaving,
  onChange,
}: NotificationPreferencesTableProps) => (
  <Table>
    <caption className="sr-only">
      What you are told about, and on which channel
    </caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Tell me when</TableHeadItem>
        {NOTIFICATION_CHANNELS.map(({ channel, heading }) => (
          <TableHeadItem key={channel} className="w-36">
            {heading}
          </TableHeadItem>
        ))}
      </tr>
    </TableHead>
    <TableBody>
      {notificationPreferences.map((notificationPreference) => {
        const { eventType } = notificationPreference;
        const eventLabel = notificationEventLabel(
          eventType,
          notificationPreferences,
        );
        const eventNote = notificationEventNote(notificationPreference);
        return (
          <TableRow key={eventType}>
            <TableCell first className="whitespace-normal">
              <span className="block font-semibold text-content">
                {eventLabel}
              </span>
              {eventNote ? (
                <span className="block text-sm font-normal text-content-secondary">
                  {eventNote}
                </span>
              ) : null}
            </TableCell>
            {NOTIFICATION_CHANNELS.map(({ channel, heading }) => (
              <TableCell key={channel}>
                <Checkbox
                  id={`notification-${eventType}-${channel}`}
                  aria-label={`${eventLabel}: ${heading}${
                    notificationPreference.locked ? " (always on)" : ""
                  }`}
                  checked={notificationPreference[channel]}
                  disabled={notificationPreference.locked || isSaving}
                  onChange={(event) =>
                    onChange(eventType, channel, event.target.checked)
                  }
                />
              </TableCell>
            ))}
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default NotificationPreferencesTable;
