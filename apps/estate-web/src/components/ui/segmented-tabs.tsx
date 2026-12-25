import classNames from "classnames";

export interface SegmentedTab<TabValue extends string> {
  value: TabValue;
  label: string;
  /** Live count after the label; left out while it is not known. */
  count?: number;
}

interface SegmentedTabsProps<TabValue extends string> {
  /** What the tabs divide, for assistive technology: "Units by status". */
  label: string;
  tabs: SegmentedTab<TabValue>[];
  value: TabValue;
  onChange: (value: TabValue) => void;
}

/**
 * The design's segmented tabs with counts (181 · Houses & units): a grey
 * track with a white pill on the chosen tab. The tabs filter one list, so
 * they are a group of pressed buttons, not separate panels.
 */
export const SegmentedTabs = <TabValue extends string>({
  label,
  tabs,
  value,
  onChange,
}: SegmentedTabsProps<TabValue>) => (
  <div
    role="group"
    aria-label={label}
    className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-md bg-line-soft p-[3px]"
  >
    {tabs.map((tab) => {
      const isSelected = tab.value === value;
      return (
        <button
          key={tab.value}
          type="button"
          aria-pressed={isSelected}
          onClick={() => onChange(tab.value)}
          className={classNames(
            "inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            isSelected
              ? "bg-white font-semibold text-content shadow-sm"
              : "font-medium text-content-secondary hover:text-content",
          )}
        >
          {tab.label}
          {tab.count !== undefined ? (
            <span
              className={classNames(
                "font-figure text-sm tabular-nums",
                isSelected ? "text-content-secondary" : "text-content-muted",
              )}
            >
              {tab.count}
            </span>
          ) : null}
        </button>
      );
    })}
  </div>
);
