import { Skeleton } from "./skeleton";
import { Table, TableBody, TableCell, TableHead, TableRow } from "./table";

interface TableSkeletonProps {
  /** Column headings of the table that is loading. */
  columns: readonly string[];
  /** How many rows to draw. */
  rows?: number;
  /** Announced to screen readers in place of the bars. */
  label: string;
}

const BAR_WIDTHS = ["w-32", "w-24", "w-28", "w-16", "w-20", "w-14"];

/**
 * A table while its first page loads: the real headings over rows of
 * bars, so the card keeps its shape and nothing jumps when the rows land.
 */
export const TableSkeleton = ({
  columns,
  rows = 6,
  label,
}: TableSkeletonProps) => (
  <div role="status">
    <span className="sr-only">{label}</span>
    <Table aria-hidden="true">
      <TableHead>
        <tr>
          {columns.map((columnHeading, columnNumber) => (
            <th
              key={columnHeading}
              scope="col"
              className={
                columnNumber === 0
                  ? "whitespace-nowrap py-2.5 pl-5 pr-3 text-left text-sm font-medium text-content-muted"
                  : "whitespace-nowrap px-3 py-2.5 text-left text-sm font-medium text-content-muted"
              }
            >
              {columnHeading}
            </th>
          ))}
        </tr>
      </TableHead>
      <TableBody>
        {Array.from({ length: rows }, (_, rowNumber) => (
          <TableRow key={rowNumber} className="hover:bg-transparent">
            {columns.map((columnHeading, columnNumber) => (
              <TableCell key={columnHeading} first={columnNumber === 0}>
                <Skeleton
                  className={`h-4 ${BAR_WIDTHS[(rowNumber + columnNumber) % BAR_WIDTHS.length] ?? "w-24"}`}
                />
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);
