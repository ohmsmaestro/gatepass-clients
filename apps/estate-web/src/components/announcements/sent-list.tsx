/** 196 · Announcements (WebAnnouncements.dc.html): the rows of the "Sent" card. */
import { formatDayAndDate, formatTime } from "@gatepass/core";
import type { Announcement } from "@/api/interfaces/announcements";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TableItemMenu } from "@/components/ui/table-item-menu";
import { TextButton } from "@/components/ui/text-link";
import {
  announcementMetaLine,
  audienceLine,
  dayKeyAtMidday,
  isPinned,
} from "@/utils/functions/announcements";
import { formatDayAndMonth } from "@/utils/functions/format";
import CategoryIcon from "./category-icon";

interface SentListProps {
  announcements: Announcement[];
  onUnpin: (announcement: Announcement) => void;
  onCancel: (announcement: Announcement) => void;
}

/** "Scheduled · Sat 26 Dec, 8:00 am" */
function scheduledLine(scheduledFor: string): string {
  return `Scheduled · ${formatDayAndDate(scheduledFor)}, ${formatTime(scheduledFor)}`;
}

/**
 * Category tile, title, one line of the message, "Residents · 19 Dec", a
 * mini bar and "77% read". A row is not a link: an announcement has no
 * page of its own. A scheduled one says when it goes and can be
 * cancelled; a pinned one can be unpinned from its menu. Nothing sent is
 * ever edited or deleted.
 */
const SentList = ({ announcements, onUnpin, onCancel }: SentListProps) => (
  <ul className="divide-y divide-line-soft">
    {announcements.map((announcement) => {
      const isScheduled = announcement.status === "SCHEDULED";
      const isStillPinned = isPinned(announcement);
      return (
        <li key={announcement.id} className="flex items-start gap-3 px-5 py-3">
          <CategoryIcon category={announcement.category} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-md font-semibold text-content">
              {announcement.title}
            </p>
            <p className="truncate text-base text-content-secondary">
              {announcement.preview}
            </p>
            {isScheduled && announcement.scheduledFor ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-content-muted">
                <span>
                  {audienceLine(announcement.audiences)} ·{" "}
                  <span className="font-medium text-info-fg">
                    {scheduledLine(announcement.scheduledFor)}
                  </span>
                </span>
                <TextButton
                  className="text-sm"
                  onClick={() => onCancel(announcement)}
                >
                  Cancel
                </TextButton>
              </p>
            ) : (
              <div className="mt-1.5 flex items-center gap-3 text-sm text-content-muted">
                <span className="min-w-0 truncate">
                  {announcementMetaLine(announcement)}
                  {isStillPinned && announcement.pinUntil
                    ? ` · pinned until ${formatDayAndMonth(dayKeyAtMidday(announcement.pinUntil))}`
                    : ""}
                </span>
                <span className="ml-auto flex shrink-0 items-center gap-2">
                  <ProgressBar
                    percent={announcement.readPct}
                    label={`${announcement.title}: read`}
                    className="!w-16"
                  />
                  <span className="font-figure font-semibold tabular-nums text-content-secondary">
                    {Math.round(announcement.readPct)}% read
                  </span>
                </span>
              </div>
            )}
          </div>
          {isStillPinned ? (
            <TableItemMenu
              label={`Actions for ${announcement.title}`}
              actions={[
                { label: "Unpin", onSelect: () => onUnpin(announcement) },
              ]}
            />
          ) : null}
        </li>
      );
    })}
  </ul>
);

export default SentList;
