import classNames from "classnames";
import { initialsOf } from "@/utils/functions/format";

interface AvatarProps {
  name: string;
  dimension?: "xs" | "sm" | "md" | "lg" | "xl";
  /** `tile` is the rounded square used for estates. */
  variant?: "circle" | "tile";
  photoUrl?: string;
  className?: string;
}

/** Initials avatar: 24 / 28 / 32 / 44 / 56 px. */
export const Avatar = ({
  name,
  dimension = "sm",
  variant = "circle",
  photoUrl,
  className,
}: AvatarProps) => {
  const avatarClasses = classNames(
    "inline-flex shrink-0 items-center justify-center overflow-hidden font-semibold",
    variant === "circle"
      ? "rounded-pill bg-primary-100 text-primary-600"
      : "rounded bg-night text-lime",
    {
      "h-6 w-6 text-tiny": dimension === "xs",
      "h-7 w-7 text-tiny": dimension === "sm",
      "h-8 w-8 text-sm": dimension === "md",
      "h-11 w-11 text-md": dimension === "lg",
      "h-14 w-14 text-title": dimension === "xl",
    },
    className,
  );

  return photoUrl ? (
    <img src={photoUrl} alt="" className={avatarClasses} />
  ) : (
    <span className={avatarClasses} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
};
