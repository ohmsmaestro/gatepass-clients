import { CheckIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";
import { Fragment } from "react";

interface StepperProps {
  /** Step names in order, e.g. "Estate", "You", "Done". */
  steps: readonly string[];
  /** Zero-based index of the step in progress; earlier steps are done. */
  activeStepIndex: number;
  className?: string;
}

/** Numbered circles joined by lines; progress only, the steps are not links. */
export const Stepper = ({
  steps,
  activeStepIndex,
  className,
}: StepperProps) => (
  <ol className={classNames("flex items-center gap-2.5", className)}>
    {steps.map((stepName, stepIndex) => {
      const isDone = stepIndex < activeStepIndex;
      const isActive = stepIndex === activeStepIndex;
      return (
        <Fragment key={stepName}>
          {stepIndex > 0 ? (
            <li
              aria-hidden="true"
              className={classNames(
                "h-px min-w-4 flex-1",
                isDone || isActive ? "bg-content" : "bg-line",
              )}
            />
          ) : null}
          <li
            aria-current={isActive ? "step" : undefined}
            className="flex shrink-0 items-center gap-2"
          >
            <span
              className={classNames(
                "inline-flex h-6 w-6 items-center justify-center rounded-pill text-sm font-semibold tabular-nums",
                {
                  "bg-primary-500 text-white": isDone,
                  "bg-content text-white": isActive,
                  "bg-neutral-bg text-content-muted": !isDone && !isActive,
                },
              )}
            >
              {isDone ? (
                <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                stepIndex + 1
              )}
            </span>
            <span
              className={classNames(
                "text-base font-semibold",
                isDone || isActive ? "text-content" : "text-content-muted",
              )}
            >
              {stepName}
              {isDone ? <span className="sr-only"> (done)</span> : null}
            </span>
          </li>
        </Fragment>
      );
    })}
  </ol>
);
