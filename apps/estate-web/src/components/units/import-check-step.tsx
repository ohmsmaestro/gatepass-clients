/** 184 · Houses & units — import units (WebImportUnits.dc.html): the check. */
import classNames from "classnames";
import type { UnitImportJob } from "@/api/interfaces/unit-imports";
import { Callout } from "@/components/ui/callout";
import { type StatusTone, toneClasses } from "@/utils/functions/status";

interface ImportCheckStepProps {
  importJob: UnitImportJob;
}

interface ResultTile {
  figure: number;
  caption: string;
  tone: StatusTone;
}

const CELL_CLASSES = "px-3.5 py-2.5 text-left text-base";
const HEADING_CLASSES =
  "px-3.5 py-2 text-left text-sm font-semibold text-content-secondary";

/**
 * What the platform found in the spreadsheet: three tiles (ready, already
 * there, need fixing) and the rows that need fixing, read-only. While the
 * check is still running the tiles wait.
 */
const ImportCheckStep = ({ importJob }: ImportCheckStepProps) => {
  if (importJob.status === "UPLOADED") {
    return (
      <p role="status" className="text-base text-content-secondary">
        Checking your spreadsheet…
      </p>
    );
  }

  const resultTiles: ResultTile[] = [
    { figure: importJob.ready, caption: "Ready to add", tone: "success" },
    {
      figure: importJob.existing,
      caption: "Already exist · skipped",
      tone: "neutral",
    },
    { figure: importJob.invalid, caption: "Need fixing", tone: "danger" },
  ];

  return (
    <>
      <dl className="grid grid-cols-3 gap-3">
        {resultTiles.map((resultTile) => (
          <div
            key={resultTile.caption}
            className={classNames(
              "flex flex-col-reverse rounded-xl px-4 py-3",
              toneClasses(resultTile.tone),
            )}
          >
            <dt className="text-sm font-medium">{resultTile.caption}</dt>
            <dd className="font-figure text-title font-semibold tabular-nums">
              {resultTile.figure}
            </dd>
          </div>
        ))}
      </dl>

      {importJob.problems.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="w-full border-collapse">
            <caption className="sr-only">Rows that need fixing</caption>
            <thead className="bg-paper">
              <tr>
                <th scope="col" className={classNames(HEADING_CLASSES, "w-16")}>
                  Row
                </th>
                <th scope="col" className={HEADING_CLASSES}>
                  Unit
                </th>
                <th scope="col" className={HEADING_CLASSES}>
                  Problem
                </th>
              </tr>
            </thead>
            <tbody>
              {importJob.problems.map((problem) => (
                <tr key={problem.rowNo} className="border-t border-line-soft">
                  <td
                    className={classNames(
                      CELL_CLASSES,
                      "font-figure tabular-nums text-content-secondary",
                    )}
                  >
                    {problem.rowNo}
                  </td>
                  <td
                    className={classNames(
                      CELL_CLASSES,
                      "font-semibold text-content",
                    )}
                  >
                    {problem.unitLabel || "—"}
                  </td>
                  <td className={classNames(CELL_CLASSES, "text-danger-fg")}>
                    {problem.messages.map((message) => (
                      <span key={message} className="block">
                        {message}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : importJob.invalid === 0 && importJob.ready > 0 ? (
        // Not designed: the artboard draws a file with two rows to fix.
        <Callout variant="success">Every new row is ready to add.</Callout>
      ) : null}

      {importJob.ready === 0 ? (
        // Not designed: nothing can be imported from this file.
        <Callout variant="warning">
          No row in this file can be added. Fix the spreadsheet, then choose
          “Replace”.
        </Callout>
      ) : null}
    </>
  );
};

export default ImportCheckStep;
