/** 181 · Houses & units (WebProperties.dc.html): the four stat cards. */
import {
  BanknotesIcon,
  HomeIcon,
  HomeModernIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import type { UnitListStats } from "@/api/interfaces/units";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";

interface UnitStatsProps {
  stats: UnitListStats;
  /** Service-charge figures are for roles with the Money area. */
  canSeeMoney: boolean;
}

/**
 * "Units", "Occupied", "Owe service charge" and "No landlord yet". The
 * artboard's fourth card, "Rent overdue", needs a count the platform does
 * not send; the count of units still waiting for a landlord takes its place.
 */
const UnitStats = ({ stats, canSeeMoney }: UnitStatsProps) => (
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
      icon={UserPlusIcon}
      label="No landlord yet"
      figure={String(stats.noLandlord)}
      caption={
        stats.noLandlord === 0
          ? "every unit has a landlord"
          : `${plural(stats.noLandlord, "unit")} to invite a landlord for`
      }
    />
  </StatCardGrid>
);

export default UnitStats;
