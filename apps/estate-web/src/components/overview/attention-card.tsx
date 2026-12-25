/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): "Needs your attention". */
import classNames from "classnames";
import { Link } from "react-router-dom";
import type { OverviewAttention } from "@/api/interfaces/overview";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { pathOfTarget } from "@/utils/functions/gate";

interface AttentionCardProps {
  attentionItems: OverviewAttention[];
}

/** The text action of each kind of row. */
const ACTION_LABELS: Record<OverviewAttention["type"], string> = {
  ROSTER_GAP: "Assign",
  LANDLORD_INVITES: "Review",
  LEVY_ARREARS: "Open",
  GATE_PHONE_OFFLINE: "Check",
};

/** Where a row goes when the platform's target cannot be read. */
const FALLBACK_PATHS: Record<OverviewAttention["type"], string> = {
  ROSTER_GAP: "/roster",
  LANDLORD_INVITES: "/landlords?tab=INVITES",
  LEVY_ARREARS: "/levies",
  GATE_PHONE_OFFLINE: "/guards",
};

/**
 * The 3 px stripe: amber for a warning, red for something urgent. An
 * information row is blue, except an offline phone, which the design
 * draws grey.
 */
function stripeClasses(attentionItem: OverviewAttention): string {
  if (attentionItem.severity === "URGENT") {
    return "bg-danger-strong";
  }
  if (attentionItem.severity === "WARNING") {
    return "bg-warning-strong";
  }
  return attentionItem.type === "GATE_PHONE_OFFLINE"
    ? "bg-content-muted"
    : "bg-info-fg";
}

/**
 * The manager's to-do list, written by the platform for the role's areas:
 * a severity stripe, a title, a detail and one text action per row. The
 * whole row is the link.
 */
const AttentionCard = ({ attentionItems }: AttentionCardProps) => (
  <Card isPadded={false} className="flex flex-col">
    <div className="px-5 pt-5">
      <CardHeader
        title="Needs your attention"
        action={
          attentionItems.length > 0 ? (
            <span className="text-sm text-content-secondary">
              {attentionItems.length} open
            </span>
          ) : undefined
        }
      />
    </div>
    {attentionItems.length === 0 ? (
      <EmptyState title="Nothing needs you right now" />
    ) : (
      <ul className="pb-2">
        {attentionItems.map((attentionItem) => (
          <li key={`${attentionItem.type}-${attentionItem.title}`}>
            <Link
              to={
                pathOfTarget(attentionItem.target) ??
                FALLBACK_PATHS[attentionItem.type]
              }
              className="flex items-stretch gap-3 px-5 py-2.5 hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
            >
              <span
                aria-hidden="true"
                className={classNames(
                  "w-[3px] shrink-0 rounded-pill",
                  stripeClasses(attentionItem),
                )}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-semibold text-content">
                  {attentionItem.title}
                </span>
                <span className="block truncate text-sm text-content-secondary">
                  {attentionItem.detail}
                </span>
              </span>
              <span className="self-center text-base font-semibold text-primary-500">
                {ACTION_LABELS[attentionItem.type]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

export default AttentionCard;
