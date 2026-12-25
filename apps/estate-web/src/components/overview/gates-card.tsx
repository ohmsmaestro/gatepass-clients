/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): "Gates". */
import classNames from "classnames";
import type { OverviewGate } from "@/api/interfaces/overview";
import Can from "@/components/guards/can";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";

interface GatesCardProps {
  gates: OverviewGate[];
}

/**
 * Each gate on one line: a dot (green online, amber offline), the gate,
 * who is on it and how its phone is doing, and today's scans. The rows
 * are not links; "Manage" opens Guards & gates for a role that holds it.
 */
const GatesCard = ({ gates }: GatesCardProps) => (
  <Card isPadded={false}>
    <div className="px-5 pt-5">
      <CardHeader
        title="Gates"
        action={
          <Can area="GUARDS">
            <TextLink to="/guards" className="text-base">
              Manage
            </TextLink>
          </Can>
        }
      />
    </div>
    {gates.length === 0 ? (
      <EmptyState title="No gates yet" />
    ) : (
      <ul className="pb-3">
        {gates.map((gate) => (
          <li key={gate.gateId} className="flex items-center gap-3 px-5 py-2">
            <span
              className={classNames(
                "h-2 w-2 shrink-0 rounded-pill",
                gate.online ? "bg-success-strong" : "bg-warning-strong",
              )}
              aria-hidden="true"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold text-content">
                {gate.name}
                <span className="sr-only">
                  {gate.online ? ", online" : ", offline"}
                </span>
              </span>
              <span className="block truncate text-sm text-content-secondary">
                {gate.line}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-figure text-md font-semibold tabular-nums text-content">
                {gate.scans}
              </span>
              <span className="block text-tiny text-content-muted">scans</span>
            </span>
          </li>
        ))}
      </ul>
    )}
  </Card>
);

export default GatesCard;
