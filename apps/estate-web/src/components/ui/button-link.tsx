import type { AnchorHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  type ButtonDimension,
  type ButtonVariant,
  buttonClassNames,
} from "./button";

interface ButtonLinkProps extends Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "href"
> {
  /** A page of the console (`/announcements`) or a `tel:` / `mailto:` address. */
  to: string;
  variant: ButtonVariant;
  dimension: ButtonDimension;
  leftSlot?: () => ReactNode;
}

const EXTERNAL_ADDRESS_PATTERN = /^(tel:|mailto:|https?:)/;

/**
 * A link drawn as a button, for a header action that goes somewhere:
 * "Message household", "Call". An action that changes something is a
 * `Button`.
 */
export const ButtonLink = ({
  to,
  variant,
  dimension,
  leftSlot,
  className,
  children,
  ...otherProps
}: ButtonLinkProps) => {
  const linkClasses = buttonClassNames(variant, dimension, className);
  const linkContent = (
    <>
      {leftSlot ? leftSlot() : null}
      {children}
    </>
  );

  return EXTERNAL_ADDRESS_PATTERN.test(to) ? (
    <a href={to} className={linkClasses} {...otherProps}>
      {linkContent}
    </a>
  ) : (
    <Link to={to} className={linkClasses} {...otherProps}>
      {linkContent}
    </Link>
  );
};
