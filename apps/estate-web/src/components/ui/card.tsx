import classNames from "classnames";
import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  isPadded?: boolean;
}

/** White surface, 1 px line border, radius 12, 20 px padding. */
export const Card = ({
  children,
  className,
  isPadded = true,
  ...otherProps
}: CardProps) => (
  <div
    className={classNames(
      "rounded-lg border border-line bg-white",
      isPadded && "p-5",
      className,
    )}
    {...otherProps}
  >
    {children}
  </div>
);

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  /** Right-aligned control: badge, segmented control or text link. */
  action?: ReactNode;
}

export const CardHeader = ({ title, subtitle, action }: CardHeaderProps) => (
  <div className="mb-4 flex items-start justify-between gap-4">
    <div>
      <h2 className="text-md font-semibold text-content">{title}</h2>
      {subtitle ? (
        <p className="mt-0.5 text-sm text-content-secondary">{subtitle}</p>
      ) : null}
    </div>
    {action}
  </div>
);
