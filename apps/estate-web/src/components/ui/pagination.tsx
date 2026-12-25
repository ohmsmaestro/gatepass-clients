import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Select } from "./select";

interface PaginationProps {
  page: number;
  pageSize: number;
  totalRows: number;
  onPageChange: (pageNumber: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  /** Noun after the count: "Showing 1–8 of 118 entries today". */
  rowsLabel?: string;
}

const PAGE_SIZE_OPTIONS = [20, 50, 100];
const SIBLING_COUNT = 1;

type PageItem = number | "gap-start" | "gap-end";

function buildPageItems(currentPage: number, pageCount: number): PageItem[] {
  const pageItems: PageItem[] = [];
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const isEdgePage = pageNumber === 1 || pageNumber === pageCount;
    const isNearCurrent = Math.abs(pageNumber - currentPage) <= SIBLING_COUNT;
    if (isEdgePage || isNearCurrent) {
      pageItems.push(pageNumber);
    } else if (pageNumber < currentPage && !pageItems.includes("gap-start")) {
      pageItems.push("gap-start");
    } else if (pageNumber > currentPage && !pageItems.includes("gap-end")) {
      pageItems.push("gap-end");
    }
  }
  return pageItems;
}

const PAGE_BUTTON_CLASSES =
  "inline-flex h-7 min-w-7 items-center justify-center rounded-sm border px-2 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40";

/** "Showing 1–8 of 118 entries" on the left, ‹ 1 2 3 … N › on the right. */
export const Pagination = ({
  page,
  pageSize,
  totalRows,
  onPageChange,
  onPageSizeChange,
  rowsLabel = "entries",
}: PaginationProps) => {
  const pageCount = Math.max(1, Math.ceil(totalRows / pageSize));
  const firstRow = totalRows === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastRow = Math.min(page * pageSize, totalRows);
  const isFirstPage = page <= 1;
  const isLastPage = page >= pageCount;

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3">
        <p className="text-sm text-content-secondary">
          Showing{" "}
          <span className="font-figure tabular-nums text-content">
            {firstRow}–{lastRow}
          </span>{" "}
          of{" "}
          <span className="font-figure tabular-nums text-content">
            {totalRows}
          </span>{" "}
          {rowsLabel}
        </p>
        {onPageSizeChange ? (
          <Select
            id="pagination-page-size"
            label="Rows per page"
            isLabelHidden
            dimension="xs"
            className="hidden w-28 md:block"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {PAGE_SIZE_OPTIONS.map((pageSizeOption) => (
              <option key={pageSizeOption} value={pageSizeOption}>
                {pageSizeOption} rows
              </option>
            ))}
          </Select>
        ) : null}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous page"
          disabled={isFirstPage}
          onClick={() => onPageChange(page - 1)}
          className={classNames(
            PAGE_BUTTON_CLASSES,
            "border-line bg-white text-content-secondary hover:bg-paper-hover",
          )}
        >
          <ChevronLeftIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <div className="hidden items-center gap-1 md:flex">
          {buildPageItems(page, pageCount).map((pageItem) =>
            typeof pageItem === "number" ? (
              <button
                key={pageItem}
                type="button"
                aria-current={pageItem === page ? "page" : undefined}
                onClick={() => onPageChange(pageItem)}
                className={classNames(
                  PAGE_BUTTON_CLASSES,
                  "font-figure tabular-nums",
                  pageItem === page
                    ? "border-primary-100 bg-primary-100 text-primary-600"
                    : "border-transparent bg-transparent text-content-secondary hover:bg-line-soft",
                )}
              >
                {pageItem}
              </button>
            ) : (
              <span
                key={pageItem}
                className="px-1 text-sm text-content-muted"
                aria-hidden="true"
              >
                …
              </span>
            ),
          )}
        </div>
        <button
          type="button"
          aria-label="Next page"
          disabled={isLastPage}
          onClick={() => onPageChange(page + 1)}
          className={classNames(
            PAGE_BUTTON_CLASSES,
            "border-line bg-white text-content-secondary hover:bg-paper-hover",
          )}
        >
          <ChevronRightIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
};
