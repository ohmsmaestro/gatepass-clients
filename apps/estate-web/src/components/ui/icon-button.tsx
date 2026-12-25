import classNames from "classnames";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: an icon-only button has no visible name. */
  "aria-label": string;
  children: ReactNode;
  variant?: "plain" | "outline";
  className?: string;
}

/** 32 px square icon button: top bar, back, close. */
const IconButton = ({
  children,
  variant = "plain",
  className,
  type = "button",
  ...otherProps
}: IconButtonProps) => (
  <button
    type={type}
    className={classNames(
      "relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-content-secondary transition ease-gp duration-150 hover:bg-line-soft hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
      variant === "outline" && "border border-line bg-white",
      className,
    )}
    {...otherProps}
  >
    {children}
  </button>
);

export default IconButton;
