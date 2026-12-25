import { Switch as HeadlessSwitch } from "@headlessui/react";
import classNames from "classnames";

interface SwitchProps {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
  /** Id of the element that names the switch (the row title). */
  labelledBy: string;
  /** Id of the element that describes it (the row's helper line). */
  describedBy?: string;
  /** Read-only for this user: drawn as it is, but cannot be changed. */
  disabled?: boolean;
  /**
   * Locked on by the platform ("Can’t be turned off"): the design's muted
   * green, announced as disabled.
   */
  isLocked?: boolean;
}

/** The design's 36 × 20 switch: green when on, grey when off. */
export const Switch = ({
  isOn,
  onChange,
  labelledBy,
  describedBy,
  disabled = false,
  isLocked = false,
}: SwitchProps) => (
  <HeadlessSwitch
    checked={isOn}
    onChange={onChange}
    disabled={disabled || isLocked}
    aria-labelledby={labelledBy}
    aria-describedby={describedBy}
    className={classNames(
      "relative inline-flex h-5 w-9 shrink-0 items-center rounded-pill transition ease-gp duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 motion-reduce:transition-none",
      isLocked
        ? "cursor-not-allowed bg-primary-300"
        : isOn
          ? "bg-primary-500"
          : "bg-line-dashed",
      disabled && !isLocked && "cursor-not-allowed opacity-60",
    )}
  >
    <span
      aria-hidden="true"
      className={classNames(
        "inline-block h-4 w-4 rounded-pill bg-white shadow-sm transition ease-gp duration-150 motion-reduce:transition-none",
        isOn ? "translate-x-[18px]" : "translate-x-0.5",
      )}
    />
  </HeadlessSwitch>
);
