/** 178 · Shift roster (WebShifts.dc.html): "Hours this week". */
import { firstNameOf } from "@gatepass/core";
import classNames from "classnames";
import type { RosterHours } from "@/api/interfaces/roster";
import { Avatar } from "@/components/ui/avatar";
import { hoursPillText } from "@/utils/functions/roster";

interface RosterHoursStripProps {
  rosterHours: RosterHours[];
}

/**
 * A pill per guard on the week's roster: initials, first name and the
 * hours planned, drafts included. Above the estate's weekly warning the
 * pill turns red and reads "84 h · over 72"; it is a warning only.
 */
const RosterHoursStrip = ({ rosterHours }: RosterHoursStripProps) => {
  if (rosterHours.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line-soft px-5 py-4">
      <h2 className="mr-1 text-sm font-semibold text-content-label">
        Hours this week
      </h2>
      <ul className="flex flex-wrap items-center gap-2">
        {rosterHours.map((guardHours) => (
          <li
            key={guardHours.guard.id}
            className={classNames(
              "inline-flex items-center gap-1.5 rounded-pill border bg-white py-1 pl-1 pr-2.5 text-sm",
              guardHours.overLimit ? "border-danger-strong" : "border-line",
            )}
          >
            <Avatar
              name={firstNameOf(guardHours.guard.name)}
              dimension="xs"
              tone={guardHours.overLimit ? "danger" : undefined}
            />
            <span className="font-semibold text-content">
              {firstNameOf(guardHours.guard.name)}
            </span>
            <span
              className={classNames(
                "font-figure tabular-nums",
                guardHours.overLimit
                  ? "font-semibold text-danger-fg"
                  : "text-content-secondary",
              )}
            >
              {hoursPillText(guardHours)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default RosterHoursStrip;
