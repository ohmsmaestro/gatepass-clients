/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): the "Today" strip. */
import { plural } from "@gatepass/core";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Overview } from "@/api/interfaces/overview";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tooltip } from "@/components/ui/tooltip";
import { formatAmountCompact } from "@/utils/functions/format";

interface KpiStripProps {
  overview: Overview;
  /** The weekday the "+12%" chip compares with: "Thursday". */
  comparedWeekday: string;
}

interface KpiCell {
  key: string;
  label: string;
  figure: string;
  caption: string;
  chip?: ReactNode;
  to: string;
}

/** "+12%" or "−4%": today's entries against the same weekday last week. */
function changeLabel(changePercent: number): string {
  return `${changePercent >= 0 ? "+" : "−"}${Math.abs(changePercent)}%`;
}

/** "1 emergency alert · 1 at the gate": incidents per tab of Incidents. */
function categoryWords(
  categoryCounts: NonNullable<
    NonNullable<Overview["openIncidents"]>["byCategory"]
  >,
): string {
  return [
    categoryCounts.emergency > 0
      ? plural(categoryCounts.emergency, "emergency alert")
      : null,
    categoryCounts.gate > 0 ? `${categoryCounts.gate} at the gate` : null,
    categoryCounts.visit > 0 ? `${categoryCounts.visit} about a visit` : null,
    categoryCounts.estate > 0
      ? `${categoryCounts.estate} around the estate`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * One card of up to four linked cells divided by hairlines: people inside,
 * today's entries, the service charge collected and the open incidents.
 * The platform leaves a figure out for a role without its area; the cell
 * is then not drawn and the others share the width.
 */
const KpiStrip = ({ overview, comparedWeekday }: KpiStripProps) => {
  const { insideNow, entriesToday, serviceCharge, openIncidents } = overview;
  const serviceChargeLevy = overview.collections?.[0];
  const cells: KpiCell[] = [];

  if (insideNow) {
    cells.push({
      key: "inside",
      label: "Inside the estate",
      figure: String(insideNow.total),
      caption: `${plural(insideNow.visitors, "visitor")} · ${insideNow.staff} staff · ${plural(insideNow.deliveries, "delivery", "deliveries")}`,
      to: "/gate-activity?tab=INSIDE",
    });
  }
  if (entriesToday) {
    cells.push({
      key: "entries",
      label: "Gate entries today",
      figure: String(entriesToday.count),
      caption: `${entriesToday.turnedAway} turned away · ${plural(entriesToday.walkIns, "walk-in")}`,
      chip:
        entriesToday.changePct === 0 ? undefined : (
          <Tooltip text={`on last ${comparedWeekday}`}>
            <StatusBadge
              status="CHANGE"
              tone={entriesToday.changePct > 0 ? "success" : "neutral"}
              label={changeLabel(entriesToday.changePct)}
            />
          </Tooltip>
        ),
      to: "/gate-activity",
    });
  }
  if (serviceCharge) {
    cells.push({
      key: "service-charge",
      label: serviceChargeLevy?.name.includes("·")
        ? `${serviceChargeLevy.name.split("·")[1]?.trim()} service charge`
        : "Service charge",
      figure: `${serviceCharge.pct}%`,
      caption: `${formatAmountCompact(serviceCharge.collectedKobo)} of ${formatAmountCompact(serviceCharge.billedKobo)} collected`,
      to: serviceChargeLevy
        ? `/levies/${encodeURIComponent(serviceChargeLevy.levyId)}`
        : "/levies",
    });
  }
  if (openIncidents) {
    const { byCategory, urgentByCategory } = openIncidents;
    const urgentChip = (
      <StatusBadge
        status="URGENT"
        tone="danger"
        label={`${openIncidents.urgent} urgent`}
      />
    );
    // Where the urgent ones are: not only emergency alerts are urgent.
    const urgentBreakdown = urgentByCategory
      ? categoryWords(urgentByCategory)
      : "";
    cells.push({
      key: "incidents",
      label: "Open incidents",
      figure: String(openIncidents.count),
      caption:
        openIncidents.count === 0 || !byCategory
          ? openIncidents.count === 0
            ? "Nothing open"
            : "Open or being watched"
          : categoryWords(byCategory),
      chip:
        openIncidents.urgent === 0 ? undefined : urgentBreakdown ? (
          <Tooltip text={urgentBreakdown}>{urgentChip}</Tooltip>
        ) : (
          urgentChip
        ),
      to: "/incidents",
    });
  }

  if (cells.length === 0) {
    return null;
  }

  return (
    <section aria-label="Today">
      <div className="flex divide-x divide-line overflow-hidden rounded-lg border border-line bg-white">
        {cells.map((cell) => (
          <Link
            key={cell.key}
            to={cell.to}
            className="min-w-0 flex-1 px-5 py-4 hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus"
          >
            <span className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-medium text-content-secondary">
                {cell.label}
              </span>
              {cell.chip}
            </span>
            <span className="mt-2 block font-figure text-stat font-semibold tabular-nums tracking-tight text-content">
              {cell.figure}
            </span>
            <span className="mt-1 block truncate text-sm text-content-secondary">
              {cell.caption}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
};

/** The strip while the dashboard loads. */
export const KpiStripSkeleton = () => (
  <div role="status">
    <span className="sr-only">Loading today’s figures</span>
    <div
      className="flex divide-x divide-line rounded-lg border border-line bg-white"
      aria-hidden="true"
    >
      {Array.from({ length: 4 }, (_, cellNumber) => (
        <div key={cellNumber} className="flex-1 px-5 py-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-7 w-16" />
          <Skeleton className="mt-2 h-3 w-36" />
        </div>
      ))}
    </div>
  </div>
);

export default KpiStrip;
