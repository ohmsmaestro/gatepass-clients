/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): "Live activity". */
import classNames from "classnames";
import { Link } from "react-router-dom";
import type { OverviewLiveActivity } from "@/api/interfaces/overview";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";
import { formatTime } from "@/utils/functions/format";
import { pathOfTarget, toneOf } from "@/utils/functions/gate";
import { toneDotClasses } from "@/utils/functions/status";

interface LiveActivityCardProps {
  activityItems: OverviewLiveActivity[];
  /** The realtime connection has been down for more than five seconds. */
  isReconnecting: boolean;
}

const ROW_CLASSES = "flex items-center gap-2.5 px-5 py-2 text-base";

/**
 * The latest six things that happened at the gates and in the estate:
 * time, a toned dot, the event in bold and its context on one line. A row
 * opens what it is about. While the realtime connection is down the header
 * says "Reconnecting…"; the list is read again when it returns.
 */
const LiveActivityCard = ({
  activityItems,
  isReconnecting,
}: LiveActivityCardProps) => (
  <Card isPadded={false}>
    <div className="px-5 pt-5">
      <CardHeader
        title="Live activity"
        action={
          <span className="flex items-center gap-3">
            {isReconnecting ? (
              <span role="status" className="text-sm text-content-muted">
                Reconnecting…
              </span>
            ) : null}
            <TextLink to="/gate-activity" className="text-base">
              View all
            </TextLink>
          </span>
        }
      />
    </div>
    {activityItems.length === 0 ? (
      <EmptyState title="Gate activity will appear here as guards check people in" />
    ) : (
      <ul className="pb-3" aria-live="polite">
        {activityItems.map((activityItem) => {
          const activityPath = pathOfTarget(activityItem.target);
          const rowContent = (
            <>
              <span className="w-14 shrink-0 font-figure text-sm tabular-nums text-content-muted">
                {formatTime(activityItem.at)}
              </span>
              <span
                aria-hidden="true"
                className={classNames(
                  "h-2 w-2 shrink-0 rounded-pill",
                  toneDotClasses(toneOf(activityItem.tone)),
                )}
              />
              <span className="min-w-0 truncate text-content-secondary">
                <strong className="font-semibold text-content">
                  {activityItem.title}
                </strong>{" "}
                {activityItem.context}
              </span>
            </>
          );
          return (
            <li key={`${activityItem.at}-${activityItem.title}`}>
              {activityPath ? (
                <Link
                  to={activityPath}
                  className={classNames(
                    ROW_CLASSES,
                    "hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus",
                  )}
                >
                  {rowContent}
                </Link>
              ) : (
                <div className={ROW_CLASSES}>{rowContent}</div>
              )}
            </li>
          );
        })}
      </ul>
    )}
  </Card>
);

export default LiveActivityCard;
