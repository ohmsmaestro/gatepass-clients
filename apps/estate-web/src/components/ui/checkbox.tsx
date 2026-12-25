import classNames from "classnames";
import type { InputHTMLAttributes, ReactNode } from "react";

interface CheckboxProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  id: string;
  className?: string;
  label?: ReactNode;
  labelDescription?: ReactNode;
  variant?: "primary" | "danger";
  dimension?: "xs" | "sm" | "md";
}

/** 16 px checkbox, radius 4, green with a white tick when checked. */
const Checkbox = ({
  id,
  className,
  label,
  labelDescription,
  variant = "primary",
  dimension = "md",
  ...otherProps
}: CheckboxProps) => (
  <div className={classNames("flex items-start gap-2", className)}>
    <input
      id={id}
      type="checkbox"
      aria-describedby={labelDescription ? `${id}-description` : undefined}
      className={classNames(
        "mt-0.5 shrink-0 cursor-pointer appearance-none rounded-xs border bg-white bg-center bg-no-repeat transition ease-gp duration-150 checked:border-primary-500 checked:bg-primary-500 checked:bg-[url('data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2016%2016%22%20fill%3D%22none%22%20stroke%3D%22white%22%20stroke-width%3D%222.2%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22M3.5%208.5l3%203%206-7%22%2F%3E%3C%2Fsvg%3E')] focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
        variant === "danger" ? "border-danger-badge" : "border-line-dashed",
        {
          "h-3 w-3": dimension === "xs",
          "h-3.5 w-3.5": dimension === "sm",
          "h-4 w-4": dimension === "md",
        },
      )}
      {...otherProps}
    />
    {label ? (
      <div className="text-base">
        <label htmlFor={id} className="cursor-pointer font-medium text-content">
          {label}
        </label>
        {labelDescription ? (
          <p id={`${id}-description`} className="text-content-secondary">
            {labelDescription}
          </p>
        ) : null}
      </div>
    ) : null}
  </div>
);

export default Checkbox;
