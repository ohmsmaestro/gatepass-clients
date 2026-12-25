/** 185 · Landlords (WebLandlords.dc.html): the four stat cards. */
import {
  ArrowTrendingUpIcon,
  HomeIcon,
  UserGroupIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import type { LandlordListStats } from "@/api/interfaces/landlords";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";

interface LandlordStatsProps {
  stats: LandlordListStats;
}

/**
 * "Landlords", "Units covered", "Tenants invited" and "Rent up to date".
 * Rent is a share of tenancies only; no amount reaches the estate.
 */
const LandlordStats = ({ stats }: LandlordStatsProps) => {
  const unitsWaiting = Math.max(0, stats.unitsTotal - stats.unitsCovered);
  const tenanciesUpToDate = Math.round(
    (stats.rentUpToDatePct * stats.tenancies) / 100,
  );

  return (
    <StatCardGrid>
      <StatCard
        icon={UsersIcon}
        label="Landlords"
        figure={String(stats.landlords)}
        caption={`${stats.active} active · ${stats.invited} invited`}
      />
      <StatCard
        icon={HomeIcon}
        label="Units covered"
        figure={`${stats.unitsCovered} / ${stats.unitsTotal}`}
        caption={
          unitsWaiting === 0
            ? "every unit has a landlord"
            : `${unitsWaiting} waiting for a landlord`
        }
      />
      <StatCard
        icon={UserGroupIcon}
        label="Tenants invited"
        figure={String(stats.tenantsInvited)}
        caption={`by landlords · ${stats.tenantsWaiting} waiting`}
      />
      <StatCard
        icon={ArrowTrendingUpIcon}
        label="Rent up to date"
        figure={`${stats.rentUpToDatePct}%`}
        caption={
          stats.tenancies === 0
            ? "no tenancies yet"
            : `${tenanciesUpToDate} of ${stats.tenancies} tenancies`
        }
      />
    </StatCardGrid>
  );
};

export default LandlordStats;
