import classNames from "classnames";
import { type StatusTone, toneDotClasses } from "@/utils/functions/status";

export interface TimelineItem {
  key: string;
  title: string;
  /** Right of the title: "3 Mar 2026". */
  time: string;
  /** Second line under the title. */
  detail?: string;
  tone?: StatusTone;
}

interface TimelineProps {
  items: TimelineItem[];
}

/**
 * The design's history timeline (186 · Emeka Okafor — landlord detail): a
 * dot and connector per entry, the title on the left and its date on the
 * right.
 */
export const Timeline = ({ items }: TimelineProps) => (
  <ol>
    {items.map((item, itemPosition) => {
      const isLastItem = itemPosition === items.length - 1;
      return (
        <li key={item.key} className="relative flex gap-3 pb-4 last:pb-0">
          {isLastItem ? null : (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-[4px] top-3.5 w-px bg-line"
            />
          )}
          <span
            aria-hidden="true"
            className={classNames(
              "relative mt-1.5 h-[9px] w-[9px] shrink-0 rounded-pill ring-2 ring-white",
              toneDotClasses(item.tone ?? "neutral"),
            )}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-base font-medium text-content">{item.title}</p>
              <p className="shrink-0 text-sm text-content-muted">{item.time}</p>
            </div>
            {item.detail ? (
              <p className="mt-0.5 text-sm text-content-secondary">
                {item.detail}
              </p>
            ) : null}
          </div>
        </li>
      );
    })}
  </ol>
);
