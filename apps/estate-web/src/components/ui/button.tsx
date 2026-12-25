import classNames from "classnames";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useOnlineStatus } from "@/components/hooks/use-online-status";
import { Spinner } from "./loader";

export type ButtonVariant =
  "primary" | "outline" | "danger" | "ghost-danger" | "link";

export type ButtonDimension = "xs" | "sm" | "md" | "lg" | "xl";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  className?: string;
  /** `md` is the console's 34 px control; `lg` is the 44 px auth button. */
  dimension: ButtonDimension;
  /** `outline` is the design's secondary button: white with a border. */
  variant: ButtonVariant;
  isLoading?: boolean;
  isBlock?: boolean;
  leftSlot?: () => ReactNode;
}

/**
 * The classes of a button, for the few controls that look like one but are
 * another element: a link (`ButtonLink`) or a menu trigger (`ActionMenu`).
 */
export function buttonClassNames(
  variant: ButtonVariant,
  dimension: ButtonDimension,
  className?: string,
  isBlock = false,
): string {
  return classNames(
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded border font-semibold transition ease-gp duration-150 active:scale-[.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
    {
      "border-transparent bg-primary-500 text-white hover:bg-primary-600":
        variant === "primary",
      "border-line bg-white text-content hover:bg-paper-hover":
        variant === "outline",
      "border-transparent bg-danger-button text-white hover:bg-danger-button-hover":
        variant === "danger",
      "border-transparent bg-transparent text-danger-fg hover:bg-danger-bg":
        variant === "ghost-danger",
      "border-transparent bg-transparent text-primary-500 hover:underline":
        variant === "link",
      "h-6 px-2 text-sm": dimension === "xs",
      "h-7 px-2.5 text-sm": dimension === "sm",
      "h-control px-3.5 text-base": dimension === "md",
      "h-11 px-4 text-md": dimension === "lg",
      "h-12 px-6 text-md": dimension === "xl",
      "w-full": isBlock,
    },
    className,
  );
}

const Button = ({
  variant,
  dimension,
  isLoading = false,
  isBlock = false,
  disabled,
  className,
  children,
  leftSlot,
  type = "button",
  ...otherProps
}: ButtonProps) => {
  const buttonClasses = buttonClassNames(
    variant,
    dimension,
    className,
    isBlock,
  );

  const isOnSolidBackground = variant === "primary" || variant === "danger";
  // Offline, nothing can be sent: submit buttons wait for the connection.
  const { isOnline } = useOnlineStatus();
  const isWaitingForConnection = type === "submit" && !isOnline;

  return (
    <button
      type={type}
      disabled={disabled || isLoading || isWaitingForConnection}
      aria-busy={isLoading}
      className={buttonClasses}
      {...otherProps}
    >
      {isLoading ? (
        <Spinner
          className={classNames(
            "h-4 w-4",
            isOnSolidBackground ? "text-white" : "text-primary-500",
          )}
        />
      ) : (
        <>
          {leftSlot ? leftSlot() : null}
          {children}
        </>
      )}
    </button>
  );
};

export default Button;
