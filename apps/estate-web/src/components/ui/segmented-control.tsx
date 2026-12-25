import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";

export type SegmentedOption<OptionValue extends string> = Omit<
  SegmentedTab<OptionValue>,
  "count"
>;

interface SegmentedControlProps<OptionValue extends string> {
  /** What the control switches, for assistive technology: "Chart range". */
  label: string;
  options: SegmentedOption<OptionValue>[];
  value: OptionValue;
  onChange: (value: OptionValue) => void;
}

/**
 * The design's small switch between views of one card: "Today · 7 days ·
 * 30 days" on 160 · Overview. It is the list tabs' track and pill without
 * counts, so the two cannot drift apart.
 */
export const SegmentedControl = <OptionValue extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<OptionValue>) => (
  <SegmentedTabs
    label={label}
    tabs={options}
    value={value}
    onChange={onChange}
  />
);
