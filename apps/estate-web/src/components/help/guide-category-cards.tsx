/** 207 · Help & support (WebHelp.dc.html): the four guide cards. */
import {
  BanknotesIcon,
  BookOpenIcon,
  DevicePhoneMobileIcon,
  ExclamationTriangleIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";
import type { HelpCategory } from "@/api/interfaces/help";
import { articleCountLabel } from "@/utils/functions/help";
import { track } from "@/utils/functions/track";

type CategoryIcon = ComponentType<SVGProps<SVGSVGElement>>;

/** The artboard's icons, in the order the platform lists the categories. */
const CATEGORY_ICONS: readonly CategoryIcon[] = [
  DevicePhoneMobileIcon,
  KeyIcon,
  BanknotesIcon,
  ExclamationTriangleIcon,
];

interface GuideCategoryCardsProps {
  categories: HelpCategory[];
}

/**
 * Icon tile, title, description and "6 articles →". A card opens its
 * guides in the help centre, in a new tab, when the platform says where
 * they are; without an address it is not a link.
 */
const GuideCategoryCards = ({ categories }: GuideCategoryCardsProps) => (
  <ul className="grid grid-cols-2 gap-4 xl:grid-cols-4">
    {categories.map((category, categoryPosition) => {
      const CategoryTileIcon = CATEGORY_ICONS[categoryPosition] ?? BookOpenIcon;
      const cardContent = (
        <>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded bg-primary-100 text-primary-500">
            <CategoryTileIcon
              className="h-[18px] w-[18px]"
              aria-hidden="true"
            />
          </span>
          <span className="mt-3 block text-md font-semibold text-content">
            {category.title}
          </span>
          <span className="mt-1 block text-base text-content-secondary">
            {category.description}
          </span>
          <span className="mt-3 block text-base font-semibold text-primary-500 group-hover:underline">
            {articleCountLabel(category.articles)}{" "}
            <span aria-hidden="true">→</span>
          </span>
        </>
      );
      const cardClasses =
        "group block h-full rounded-lg border border-line bg-white p-4";
      return (
        <li key={category.title}>
          {category.url ? (
            <a
              href={category.url}
              target="_blank"
              rel="noreferrer"
              className={`${cardClasses} hover:border-line-dashed focus:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
              onClick={() =>
                track("help_guide_opened", { category: category.title })
              }
            >
              {cardContent}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <div className={cardClasses}>{cardContent}</div>
          )}
        </li>
      );
    })}
  </ul>
);

export default GuideCategoryCards;
