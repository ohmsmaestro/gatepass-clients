/** 181 · Houses & units (WebProperties.dc.html): the four stat cards. */
import {
  BanknotesIcon,
  ClockIcon,
  HomeIcon,
  HomeModernIcon,
} from "@heroicons/react/24/outline";
import type { UnitListStats } from "@/api/interfaces/units";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";

interface UnitStatsProps {
  stats: UnitListStats;
  /** Service-charge figures are for roles with the Money area. */
  canSeeMoney: boolean;
  /**
   * Tenancies whose rent is overdue: a count of units, never an amount.
   * `undefined` until it is known (or when it cannot be read).
   */
  rentOverdueUnits: number | undefined;
}

/** Shown in place of a figure that is not known yet. */
const UNKNOWN_FIGURE = "—";

/**
 * "Units", "Occupied", "Owe service charge" and "Rent overdue". Rent is a
 * status only (estate PRD: the estate never sees rent amounts): the
 * fourth card counts the units whose rent is overdue and shows no naira
 * figure.
 */
const UnitStats = ({
  stats,
  canSeeMoney,
  rentOverdueUnits,
}: UnitStatsProps) => (
  <StatCardGrid>
    <StatCard
      icon={HomeIcon}
      label="Units"
      figure={String(stats.units)}
      caption="houses and flats"
    />
    <StatCard
      icon={HomeModernIcon}
      label="Occupied"
      figure={String(stats.occupied)}
      caption={`${stats.vacant} vacant · billed to landlords`}
    />
    {canSeeMoney ? (
      <StatCard
        icon={BanknotesIcon}
        label="Owe service charge"
        figure={String(stats.owesServiceCharge)}
        caption="reminders automatic"
      />
    ) : null}
    <StatCard
      icon={ClockIcon}
      label="Rent overdue"
      figure={
        rentOverdueUnits === undefined
          ? UNKNOWN_FIGURE
          : String(rentOverdueUnits)
      }
      caption="status only · landlords follow up"
    />
  </StatCardGrid>
);

export default UnitStats;
