/** 192 · Levies & payments (WebLevies.dc.html): "Export statement" and "Statement" (menu not designed). */
import { Popover } from "@headlessui/react";
import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { useMemo, useState } from "react";
import type { ExportCreateRequest } from "@/api/interfaces/exports";
import Button, { buttonClassNames } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { recentMonthOptions } from "@/utils/functions/levies";

type StatementFormat = "PDF" | "CSV";

interface StatementMenuProps {
  /** `button` is the header's "Export statement"; `link` the card's "Statement". */
  variant: "button" | "link";
  /** Tells the two menus on the page apart: "header", "payments". */
  idPrefix: string;
  isExporting: boolean;
  onExport: (exportRequest: ExportCreateRequest) => void;
}

const LINK_CLASSES =
  "rounded-xs text-base font-semibold text-primary-500 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2";

/**
 * The estate statement of payments and settlements for a month, as a PDF
 * or CSV file (estate PRD 6.11). The month starts on the current one. The
 * file is built by an export job, so it follows the estate's own money
 * only and is audited.
 */
const StatementMenu = ({
  variant,
  idPrefix,
  isExporting,
  onExport,
}: StatementMenuProps) => {
  const monthOptions = useMemo(() => recentMonthOptions(), []);
  const [month, setMonth] = useState(monthOptions[0]?.value ?? "");

  function exportStatement(format: StatementFormat, closeMenu: () => void) {
    onExport({ kind: "ESTATE_STATEMENT", format, params: { month } });
    closeMenu();
  }

  return (
    <Popover className="relative">
      <Popover.Button
        className={
          variant === "button"
            ? buttonClassNames("outline", "md")
            : LINK_CLASSES
        }
      >
        {variant === "button" ? (
          <>
            <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
            Export statement
          </>
        ) : (
          "Statement"
        )}
      </Popover.Button>
      <Popover.Panel
        className={classNames(
          "absolute right-0 z-20 mt-1 w-[264px] rounded-md border border-line bg-white p-3 text-left shadow-overlay focus:outline-none",
        )}
      >
        {({ close }) => (
          <div className="flex flex-col gap-3">
            <Select
              id={`${idPrefix}-statement-month`}
              label="Month"
              dimension="md"
              value={month}
              onChange={(changeEvent) => setMonth(changeEvent.target.value)}
            >
              {monthOptions.map((monthOption) => (
                <option key={monthOption.value} value={monthOption.value}>
                  {monthOption.label}
                </option>
              ))}
            </Select>
            <p className="text-sm text-content-secondary">
              Payments and settlements to the estate account.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                dimension="md"
                isBlock
                disabled={isExporting}
                onClick={() => exportStatement("CSV", close)}
              >
                Export CSV
              </Button>
              <Button
                variant="primary"
                dimension="md"
                isBlock
                disabled={isExporting}
                onClick={() => exportStatement("PDF", close)}
              >
                Download PDF
              </Button>
            </div>
          </div>
        )}
      </Popover.Panel>
    </Popover>
  );
};

export default StatementMenu;
