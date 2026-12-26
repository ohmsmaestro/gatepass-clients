/** 181 · Houses & units (WebProperties.dc.html): the four stat cards. */
import {
  BanknotesIcon,
  ClockIcon,
  HomeIcon,
  HomeModernIcon,
} from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import type { UnitListStats } from "@/api/interfaces/units";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";
import { formatAmountCompact } from "@/utils/functions/format";

interface UnitStatsProps {
  stats: UnitListStats;
  /** Service-charge figures are for roles with the Money area. */
  canSeeMoney: boolean;
}

/** Shown in place of a figure the platform did not send. */
const UNKNOWN_FIGURE = "—";
const RENT_STATUS_CAPTION = "status only · landlords follow up";

/**
 * Under "Units": "52 houses · 34 flats" (181 · Houses & units). A
 * platform that does not send the split yet gets the plain words.
 */
function unitsCaption(stats: UnitListStats): string {
  const { houses, flats } = stats;
  if (typeof houses !== "number" || typeof flats !== "number") {
    return "houses and flats";
  }
  return `${plural(houses, "house")} · ${plural(flats, "flat")}`;
}

/**
 * Under "Owe service charge": "₦1.43m · reminders automatic". The total
 * is the estate's own money and is sent only to roles with Money; when
 * it is not sent there is no figure.
 */
function serviceChargeCaption(stats: UnitListStats): string {
  const { serviceChargeOwedKobo } = stats;
  return typeof serviceChargeOwedKobo === "number"
    ? `${formatAmountCompact(serviceChargeOwedKobo)} · reminders automatic`
    : "reminders automatic";
}

/**
 * Under "Rent overdue": how long the longest overdue rent has been
 * overdue, in days ("longest 23 days"). Never a naira figure.
 */
function rentOverdueCaption(stats: UnitListStats): string {
  const { longestOverdueDays } = stats;
  if (
    !stats.rentOverdue ||
    longestOverdueDays === undefined ||
    longestOverdueDays === null ||
    longestOverdueDays <= 0
  ) {
    return RENT_STATUS_CAPTION;
  }
  // Proposed copy
  return `longest ${plural(longestOverdueDays, "day")} · status only`;
}

/**
 * "Units", "Occupied", "Owe service charge" and "Rent overdue". The
 * service-charge card and its naira total are for roles with Money. Rent is a
 * status only (estate PRD: the estate never sees rent amounts): the
 * fourth card shows the platform's count of homes whose rent is overdue
 * (`stats.rentOverdue`) and the longest time overdue in days, and no
 * naira figure.
 */
const UnitStats = ({ stats, canSeeMoney }: UnitStatsProps) => (
  <StatCardGrid>
    <StatCard
      icon={HomeIcon}
      label="Units"
      figure={String(stats.units)}
      caption={unitsCaption(stats)}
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
        caption={serviceChargeCaption(stats)}
      />
    ) : null}
    <StatCard
      icon={ClockIcon}
      label="Rent overdue"
      figure={
        stats.rentOverdue === undefined
          ? UNKNOWN_FIGURE
          : String(stats.rentOverdue)
      }
      caption={rentOverdueCaption(stats)}
    />
  </StatCardGrid>
);

export default UnitStats;
