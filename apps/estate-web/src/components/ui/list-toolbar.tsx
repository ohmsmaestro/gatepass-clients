import type { ReactNode } from "react";

interface ListToolbarProps {
  /** Left: the segmented tabs with counts. */
  tabs?: ReactNode;
  /** Right, first: the search field. */
  search?: ReactNode;
  /** Right, after the search: the dashed filter and sort chips. */
  children?: ReactNode;
}

/**
 * The top of a list card (164 · Gate activity, 181 · Houses & units):
 * tabs on the left, search and filter chips on the right, on the same
 * white surface as the table with no divider under it. The groups wrap
 * before a control is squeezed.
 */
export const ListToolbar = ({ tabs, search, children }: ListToolbarProps) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pb-4 pt-4">
    <div className="min-w-0">{tabs}</div>
    <div className="flex flex-wrap items-center gap-2">
      {search}
      {children}
    </div>
  </div>
);
