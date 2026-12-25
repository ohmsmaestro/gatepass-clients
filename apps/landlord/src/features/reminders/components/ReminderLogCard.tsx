import {
  Avatar,
  EmptyState,
  initialsOf,
  ListCard,
  ListRow,
  StatusPill,
} from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";
import type { ReminderLogRow } from "../model/reminderLog";

interface ReminderLogCardProps {
  rows: readonly ReminderLogRow[];
}

/**
 * "Recently sent for you": who was reminded, why, by which channel and
 * when, with the delivery status. The rows only inform; with none the card
 * reads "No reminders sent yet."
 */
export function ReminderLogCard({ rows }: ReminderLogCardProps) {
  if (rows.length === 0) {
    return <EmptyState variant="inline" title={copy.s126.logEmpty} />;
  }
  return (
    <ListCard accessibilityLabel={copy.s126.recentlySent}>
      {rows.map((row) => (
        <ListRow
          key={row.key}
          leading={
            <Avatar
              initials={initialsOf(row.tenantName)}
              tone={row.avatarTone}
              dimension="compact"
            />
          }
          title={row.title}
          subtitle={row.detail}
          trailing={
            <StatusPill tone={row.statusTone} label={row.statusLabel} />
          }
        />
      ))}
    </ListCard>
  );
}
