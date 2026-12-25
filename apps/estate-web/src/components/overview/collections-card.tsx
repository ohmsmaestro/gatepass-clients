/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): "Collections". */
import { BellIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router-dom";
import type { OverviewCollection } from "@/api/interfaces/overview";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextLink } from "@/components/ui/text-link";
import { formatDayAndMonth } from "@/utils/functions/format";

interface CollectionsCardProps {
  collections: OverviewCollection[];
  /** The day the platform sends the next reminder, `YYYY-MM-DD`. */
  nextReminderOn: string | null;
}

/**
 * How far each open levy is paid: its name, "67 / 86", the percent and a
 * 4 px bar. A row opens the levy. Reminders are sent by the platform; the
 * footer only says when the next one goes.
 */
const CollectionsCard = ({
  collections,
  nextReminderOn,
}: CollectionsCardProps) => (
  <Card isPadded={false} className="flex flex-col">
    <div className="px-5 pt-5">
      <CardHeader
        title="Collections"
        action={
          <TextLink to="/levies" className="text-base">
            Levies
          </TextLink>
        }
      />
    </div>
    {collections.length === 0 ? (
      <EmptyState title="No levies are being collected" />
    ) : (
      <ul className="flex-1 pb-2">
        {collections.map((collection) => (
          <li key={collection.levyId}>
            <Link
              to={`/levies/${encodeURIComponent(collection.levyId)}`}
              className="block px-5 py-2 hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
            >
              <span className="flex items-baseline justify-between gap-3 text-base">
                <span className="min-w-0 truncate font-medium text-content">
                  {collection.name}
                </span>
                <span className="shrink-0 font-figure text-sm tabular-nums text-content-secondary">
                  {collection.paid} / {collection.billed} ·{" "}
                  <strong className="font-semibold text-content">
                    {collection.pct}%
                  </strong>
                </span>
              </span>
              <ProgressBar
                percent={collection.pct}
                label={`${collection.name}: ${collection.paid} of ${collection.billed} paid`}
                className="mt-1.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    )}
    {nextReminderOn ? (
      <p className="flex items-center gap-1.5 border-t border-line-soft px-5 py-3 text-sm text-content-secondary">
        <BellIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Next automatic reminder on{" "}
        {formatDayAndMonth(`${nextReminderOn}T12:00:00+01:00`)}
      </p>
    ) : null}
  </Card>
);

export default CollectionsCard;
