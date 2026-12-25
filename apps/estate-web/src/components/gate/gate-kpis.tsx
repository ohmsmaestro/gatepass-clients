/** 164 · Gate activity (WebGateActivity.dc.html): the four KPI cards. */
import {
  ArrowRightOnRectangleIcon,
  BoltIcon,
  NoSymbolIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import type {
  GateActivityKpis,
  GateActivityTabCounts,
} from "@/api/interfaces/gate";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";
import { formatCheckTime } from "@/utils/functions/gate";

interface GateKpisProps {
  kpis: GateActivityKpis;
  tabCounts: GateActivityTabCounts;
  /** The log shows today: the first card reads "Entries today". */
  isToday: boolean;
  /**
   * The weekday the change is measured against ("Thursday"); left out for
   * a range of days, which has nothing to compare with.
   */
  comparedWeekday?: string;
}

/** "↑ 12% on last Thursday", "↓ 4% on last Thursday" or "Same as last Thursday". */
function changeCaption(changePercent: number, comparedWeekday: string): string {
  if (changePercent === 0) {
    return `Same as last ${comparedWeekday}`;
  }
  return `${changePercent > 0 ? "↑" : "↓"} ${Math.abs(changePercent)}% on last ${comparedWeekday}`;
}

/**
 * The figures of the chosen day: entries against the same weekday last
 * week, who is inside now, who was turned away and why, and how fast and
 * how often offline the passes were checked.
 */
const GateKpis = ({
  kpis,
  tabCounts,
  isToday,
  comparedWeekday,
}: GateKpisProps) => {
  const { insideNow, turnedAway } = kpis;
  const insideTotal = insideNow.visitors + insideNow.staff + insideNow.riders;

  return (
    <StatCardGrid>
      <StatCard
        icon={ArrowRightOnRectangleIcon}
        label={isToday ? "Entries today" : "Entries"}
        figure={String(kpis.entries)}
        caption={
          comparedWeekday
            ? changeCaption(kpis.changePct, comparedWeekday)
            : "Over these days"
        }
      />
      <StatCard
        icon={UsersIcon}
        label="Inside now"
        figure={String(insideTotal)}
        caption={`${plural(insideNow.visitors, "visitor")} · ${insideNow.staff} staff · ${plural(insideNow.riders, "rider")}`}
      />
      <StatCard
        icon={NoSymbolIcon}
        label="Turned away"
        figure={String(tabCounts.turnedAway)}
        caption={`${plural(turnedAway.walkInDeclined, "walk-in")} declined · ${turnedAway.refusedId} refused ID`}
      />
      <StatCard
        icon={BoltIcon}
        label="Average check"
        figure={kpis.entries > 0 ? formatCheckTime(kpis.avgCheckMs) : "—"}
        caption={`${kpis.offlinePct}% checked offline`}
      />
    </StatCardGrid>
  );
};

export default GateKpis;
