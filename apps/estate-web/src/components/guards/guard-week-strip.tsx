/** 173 · Musa Abubakar — guard detail (WebGuardDetail.dc.html): "This week". */
import {
  addDaysToDayKey,
  formatWeekday,
  parseDayKey,
  todayDayKey,
} from "@gatepass/core";
import classNames from "classnames";
import type { GuardShiftRow } from "@/api/interfaces/guards";
import { isWorkedShift } from "@/utils/functions/guards";

interface GuardWeekStripProps {
  weekRoster: GuardShiftRow[];
}

const DAYS_PER_WEEK = 7;

function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/** Monday of the week a day falls in. */
function mondayOf(dayKey: string): string {
  const weekday = new Date(noonOf(dayKey)).getUTCDay();
  return addDaysToDayKey(dayKey, weekday === 0 ? -6 : 1 - weekday);
}

/**
 * Seven day tiles, Monday to Sunday: the gate the guard works that day or
 * "Off". Today's tile is dark with a lime day label. The week is the one
 * the platform's shifts fall in, or the current one when there are none.
 */
const GuardWeekStrip = ({ weekRoster }: GuardWeekStripProps) => {
  const today = todayDayKey();
  const workedShifts = weekRoster.filter(isWorkedShift);
  const weekStart = mondayOf(workedShifts[0]?.date ?? today);
  const weekDays = Array.from({ length: DAYS_PER_WEEK }, (_, dayNumber) =>
    addDaysToDayKey(weekStart, dayNumber),
  );

  return (
    <ol className="grid grid-cols-7 gap-1.5">
      {weekDays.map((weekDay) => {
        const dayShift = workedShifts.find((shift) => shift.date === weekDay);
        const isToday = weekDay === today;
        return (
          <li
            key={weekDay}
            aria-current={isToday ? "date" : undefined}
            className={classNames(
              "rounded px-1 py-2 text-center",
              isToday ? "bg-night" : "bg-paper",
            )}
          >
            <span
              className={classNames(
                "block text-tiny font-medium",
                isToday ? "text-lime" : "text-content-muted",
              )}
            >
              {formatWeekday(noonOf(weekDay))} {parseDayKey(weekDay)?.day}
            </span>
            <span
              className={classNames(
                "mt-0.5 block truncate text-sm font-semibold",
                isToday && "text-white",
                !isToday && (dayShift ? "text-content" : "text-content-muted"),
              )}
            >
              {dayShift ? dayShift.gateName : "Off"}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

export default GuardWeekStrip;
