/** 162 · Global search over the overview (WebSearch.dc.html): one row. */
import {
  ArrowsRightLeftIcon,
  ArrowTopRightOnSquareIcon,
  ClockIcon,
  HomeModernIcon,
  NoSymbolIcon,
  TicketIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, SVGProps } from "react";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  type SearchRow,
  type SearchRowVisual,
  splitAtMatch,
} from "@/utils/functions/search";

type RowIcon = ComponentType<SVGProps<SVGSVGElement>>;

const ROW_ICONS: Record<string, RowIcon> = {
  pass: TicketIcon,
  visit: ArrowsRightLeftIcon,
  house: HomeModernIcon,
  page: ArrowTopRightOnSquareIcon,
  recent: ClockIcon,
  watchlist: NoSymbolIcon,
  landlord: UserPlusIcon,
};

const ACTION_TILE_CLASSES: Record<string, string> = {
  watchlist: "bg-danger-bg text-danger-fg",
  landlord: "bg-primary-100 text-primary-500",
};

interface RowVisualProps {
  visual: SearchRowVisual;
  name: string;
}

/** Initials for a person; an icon tile for everything else. */
const RowVisual = ({ visual, name }: RowVisualProps) => {
  if (visual.kind === "avatar") {
    return <Avatar name={name} dimension="md" tone={visual.tone} />;
  }
  const TileIcon = ROW_ICONS[visual.icon] ?? ArrowTopRightOnSquareIcon;
  return (
    <span
      className={classNames(
        "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded",
        visual.kind === "action"
          ? ACTION_TILE_CLASSES[visual.icon]
          : "bg-neutral-bg text-content-secondary",
      )}
    >
      <TileIcon className="h-4 w-4" aria-hidden="true" />
    </span>
  );
};

interface SearchResultRowProps {
  id: string;
  searchRow: SearchRow;
  /** The typed words, drawn bold where the title holds them. */
  search: string;
  /** The row ↵ opens: the keyboard's place in the list. */
  isActive: boolean;
  onSelect: () => void;
  onPointerMove: () => void;
}

/**
 * Avatar or icon tile, bold title, grey subtitle and, on the right, a
 * badge ("Inside") or the key of a quick action ("W"). The row is an
 * option of the palette's list: the input keeps the focus.
 */
const SearchResultRow = ({
  id,
  searchRow,
  search,
  isActive,
  onSelect,
  onPointerMove,
}: SearchResultRowProps) => {
  const titleParts = splitAtMatch(searchRow.title, search);
  return (
    <li
      id={id}
      role="option"
      aria-selected={isActive}
      onClick={onSelect}
      onPointerMove={onPointerMove}
      className={classNames(
        "mx-2 flex cursor-pointer items-center gap-3 rounded px-3 py-2",
        isActive && "bg-primary-50",
      )}
    >
      <RowVisual visual={searchRow.visual} name={searchRow.title} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold text-content">
          {titleParts.before}
          {titleParts.match ? (
            <mark className="bg-transparent font-bold text-content">
              {titleParts.match}
            </mark>
          ) : null}
          {titleParts.after}
        </span>
        <span className="block truncate text-sm text-content-secondary">
          {searchRow.subtitle}
        </span>
      </span>
      {searchRow.badge ? (
        <StatusBadge
          status={searchRow.badge.label}
          label={searchRow.badge.label}
          tone={searchRow.badge.tone}
        />
      ) : null}
      {searchRow.shortcutKey ? (
        <kbd
          title={`Alt + ${searchRow.shortcutKey}`}
          className="rounded-sm border border-line px-1.5 font-body text-tiny text-content-secondary"
        >
          {searchRow.shortcutKey}
        </kbd>
      ) : null}
    </li>
  );
};

export default SearchResultRow;
