import classNames from "classnames";
import type {
  HTMLAttributes,
  ReactNode,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";

type CellAlignment = "left" | "right" | "center";

const ALIGNMENT_CLASSES: Record<CellAlignment, string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

interface TableProps extends HTMLAttributes<HTMLTableElement> {
  /** Rendered under the table, usually a `TableFooter` with `Pagination`. */
  footer?: ReactNode;
}

export const Table = ({
  children,
  className,
  footer,
  ...otherProps
}: TableProps) => (
  <div className="w-full">
    <div className="overflow-x-auto">
      <table
        className={classNames(
          "min-w-full border-collapse text-base",
          className,
        )}
        {...otherProps}
      >
        {children}
      </table>
    </div>
    {footer}
  </div>
);

interface TableHeadProps extends HTMLAttributes<HTMLTableSectionElement> {
  variant?: "primary" | "gray";
}

export const TableHead = ({
  children,
  className,
  variant = "gray",
  ...otherProps
}: TableHeadProps) => (
  <thead
    className={classNames(
      "border-b border-line",
      variant === "primary" ? "bg-primary-50" : "bg-paper-side",
      className,
    )}
    {...otherProps}
  >
    {children}
  </thead>
);

interface TableHeadItemProps extends ThHTMLAttributes<HTMLTableCellElement> {
  first?: boolean;
  last?: boolean;
  alignment?: CellAlignment;
}

export const TableHeadItem = ({
  children,
  className,
  first = false,
  last = false,
  alignment = "left",
  ...otherProps
}: TableHeadItemProps) => (
  <th
    scope="col"
    className={classNames(
      "whitespace-nowrap px-3 py-2.5 text-sm font-medium text-content-muted",
      ALIGNMENT_CLASSES[last && alignment === "left" ? "right" : alignment],
      first && "pl-5",
      last && "pr-5",
      className,
    )}
    {...otherProps}
  >
    {children}
  </th>
);

export const TableBody = ({
  children,
  className,
  ...otherProps
}: HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody className={className} {...otherProps}>
    {children}
  </tbody>
);

interface TableRowProps extends HTMLAttributes<HTMLTableRowElement> {
  striped?: boolean;
  isSelected?: boolean;
}

export const TableRow = ({
  children,
  className,
  striped = false,
  isSelected = false,
  onClick,
  ...otherProps
}: TableRowProps) => (
  <tr
    onClick={onClick}
    aria-selected={isSelected || undefined}
    className={classNames(
      "border-b border-line-soft last:border-b-0 hover:bg-paper-hover",
      striped && "even:bg-paper-side",
      isSelected && "bg-paper-selected hover:bg-paper-selected",
      onClick && "cursor-pointer",
      className,
    )}
    {...otherProps}
  >
    {children}
  </tr>
);

interface TableCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  first?: boolean;
  last?: boolean;
  alignment?: CellAlignment;
}

export const TableCell = ({
  children,
  className,
  first = false,
  last = false,
  alignment = "left",
  ...otherProps
}: TableCellProps) => (
  <td
    className={classNames(
      "whitespace-nowrap px-3 py-3 text-content-secondary",
      ALIGNMENT_CLASSES[last && alignment === "left" ? "right" : alignment],
      first && "pl-5 font-medium text-content",
      last && "pr-5",
      className,
    )}
    {...otherProps}
  >
    {children}
  </td>
);

export const TableFooter = ({
  children,
  className,
  ...otherProps
}: HTMLAttributes<HTMLDivElement>) => (
  <div
    className={classNames("border-t border-line px-5 py-3", className)}
    {...otherProps}
  >
    {children}
  </div>
);
