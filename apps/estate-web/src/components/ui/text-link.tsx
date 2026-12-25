import classNames from "classnames";
import type { ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router-dom";

const TEXT_LINK_CLASSES =
  "rounded-xs font-semibold text-primary-500 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2";

/** The design's green 600-weight text link, for navigation. */
export const TextLink = ({ className, children, ...otherProps }: LinkProps) => (
  <Link className={classNames(TEXT_LINK_CLASSES, className)} {...otherProps}>
    {children}
  </Link>
);

const RECORD_LINK_CLASSES =
  "rounded-xs font-semibold text-content hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * The design's ink 600-weight link on a record's name in a table or list
 * ("House 12", "Emeka Okafor"): it opens the record.
 */
export const RecordLink = ({
  className,
  children,
  ...otherProps
}: LinkProps) => (
  <Link className={classNames(RECORD_LINK_CLASSES, className)} {...otherProps}>
    {children}
  </Link>
);

/** The same link drawn on a button, for an action inside a sentence. */
export const TextButton = ({
  className,
  children,
  type = "button",
  ...otherProps
}: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type={type}
    className={classNames(
      TEXT_LINK_CLASSES,
      "whitespace-nowrap disabled:cursor-not-allowed disabled:text-content-muted disabled:no-underline",
      className,
    )}
    {...otherProps}
  >
    {children}
  </button>
);
