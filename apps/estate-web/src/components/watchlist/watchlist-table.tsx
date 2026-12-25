/** 166 · Watchlist (WebWatchlist.dc.html): the watchlist table. */
import type { WatchlistEntry } from "@/api/interfaces/watchlist";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TableItemMenu } from "@/components/ui/table-item-menu";
import { RecordLink } from "@/components/ui/text-link";
import {
  shortPersonName,
  watchlistActionBadge,
  watchlistAvatarName,
  watchlistEntryDescription,
  watchlistLastsText,
} from "@/utils/functions/watchlist";

/** The headings, also drawn by the table's skeleton. */
export const WATCHLIST_COLUMN_HEADINGS = [
  "Person or vehicle",
  "Reason",
  "Incident",
  "Added by",
  "Lasts",
  "At the gate",
];

interface WatchlistTableProps {
  watchlistEntries: WatchlistEntry[];
  /** Left out on the Expired tab, which has no actions. */
  onRemove?: (watchlistEntry: WatchlistEntry) => void;
}

/**
 * Person or vehicle · Reason · Incident · Added by · Lasts · At the gate.
 * The incident is a link to its page. An active row carries one action,
 * "Remove from watchlist" (not designed; estate PRD 6.4); an entry is
 * never edited.
 */
const WatchlistTable = ({
  watchlistEntries,
  onRemove,
}: WatchlistTableProps) => (
  <Table>
    <caption className="sr-only">People and vehicles on the watchlist</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Person or vehicle</TableHeadItem>
        <TableHeadItem>Reason</TableHeadItem>
        <TableHeadItem>Incident</TableHeadItem>
        <TableHeadItem>Added by</TableHeadItem>
        <TableHeadItem>Lasts</TableHeadItem>
        <TableHeadItem className={onRemove ? undefined : "pr-5"}>
          At the gate
        </TableHeadItem>
        {onRemove ? (
          <TableHeadItem className="pr-5">
            <span className="sr-only">Actions</span>
          </TableHeadItem>
        ) : null}
      </tr>
    </TableHead>
    <TableBody>
      {watchlistEntries.map((watchlistEntry) => {
        const description = watchlistEntryDescription(watchlistEntry);
        const action = watchlistActionBadge(watchlistEntry.action);
        const isActive = watchlistEntry.status === "ACTIVE";
        return (
          <TableRow key={watchlistEntry.id}>
            <TableCell first>
              <span className="flex items-center gap-2.5">
                <Avatar
                  name={watchlistAvatarName(watchlistEntry.nameOrDescription)}
                  dimension="md"
                  tone={
                    isActive && watchlistEntry.action === "STOP"
                      ? "danger"
                      : "neutral"
                  }
                />
                <span className="min-w-0">
                  <span className="block">
                    {watchlistEntry.nameOrDescription}
                  </span>
                  {description ? (
                    <span className="block font-figure text-sm font-normal tabular-nums text-content-secondary">
                      {description}
                    </span>
                  ) : null}
                </span>
              </span>
            </TableCell>
            <TableCell className="max-w-[280px] whitespace-normal">
              {watchlistEntry.reason}
            </TableCell>
            <TableCell className="font-figure tabular-nums">
              {watchlistEntry.incidentId && watchlistEntry.incidentReference ? (
                <RecordLink
                  to={`/incidents/${encodeURIComponent(watchlistEntry.incidentId)}`}
                >
                  {watchlistEntry.incidentReference}
                </RecordLink>
              ) : (
                (watchlistEntry.incidentReference ?? "—")
              )}
            </TableCell>
            <TableCell>
              {shortPersonName(watchlistEntry.addedBy.name) || "—"}
            </TableCell>
            <TableCell>{watchlistLastsText(watchlistEntry)}</TableCell>
            <TableCell className={onRemove ? undefined : "pr-5"}>
              <StatusBadge
                status={watchlistEntry.action}
                tone={isActive ? action.tone : "neutral"}
                label={action.label}
              />
            </TableCell>
            {onRemove ? (
              <TableCell className="pr-5 text-right">
                <TableItemMenu
                  label={`Actions for ${watchlistEntry.nameOrDescription}`}
                  actions={[
                    {
                      label: "Remove from watchlist",
                      tone: "danger",
                      onSelect: () => onRemove(watchlistEntry),
                    },
                  ]}
                />
              </TableCell>
            ) : null}
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default WatchlistTable;
