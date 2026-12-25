/** 196 · Announcements (WebAnnouncements.dc.html): the category tile of a "Sent" row. */
import {
  CreditCardIcon,
  MegaphoneIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, SVGProps } from "react";
import type { AnnouncementCategory } from "@/api/interfaces/announcements";
import { type StatusTone, toneClasses } from "@/utils/functions/status";

/** The design's water drop; the icon set has none. */
const WaterDropIcon = (iconProps: SVGProps<SVGSVGElement>) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    {...iconProps}
  >
    <path d="M12 3.25c3.1 3.6 5.75 6.9 5.75 10.25a5.75 5.75 0 0 1-11.5 0C6.25 10.15 8.9 6.85 12 3.25Z" />
  </svg>
);

const CATEGORY_TILES: Record<
  AnnouncementCategory,
  { icon: ComponentType<SVGProps<SVGSVGElement>>; tone: StatusTone }
> = {
  WATER: { icon: WaterDropIcon, tone: "warning" },
  SECURITY: { icon: ShieldCheckIcon, tone: "success" },
  BILLING: { icon: CreditCardIcon, tone: "info" },
  GENERAL: { icon: MegaphoneIcon, tone: "neutral" },
};

interface CategoryIconProps {
  category: AnnouncementCategory;
}

/**
 * Amber water drop, green shield, blue card, or a grey megaphone for an
 * announcement the platform filed under no category. Decorative: the
 * title beside it says what the announcement is about.
 */
const CategoryIcon = ({ category }: CategoryIconProps) => {
  const categoryTile = CATEGORY_TILES[category] ?? CATEGORY_TILES.GENERAL;
  const TileIcon = categoryTile.icon;
  return (
    <span
      aria-hidden="true"
      className={classNames(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
        toneClasses(categoryTile.tone),
      )}
    >
      <TileIcon className="h-4 w-4" />
    </span>
  );
};

export default CategoryIcon;
