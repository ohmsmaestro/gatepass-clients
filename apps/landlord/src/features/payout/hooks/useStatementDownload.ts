import { useToast } from "@gatepass/mobile-ui";
import { useCallback, useState } from "react";
import { toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  type StatementExportRequest,
  monthDateRange,
  shareExportedFile,
  useStatementExport,
} from "../../../shared/exports/useStatementExport";

export type StatementFormat = StatementExportRequest["format"];

/**
 * A statement of one `YYYY-MM` month, for "PDF" / "CSV" on 133
 * (`LANDLORD_STATEMENT`) and "Download statement" on 135
 * (`SETTLEMENT_STATEMENT`) (TICKETS LND-184). It says "Preparing your
 * statement…", then "Statement ready" and opens the share sheet with the
 * file, or says it will be announced by a
 * notification when it takes longer than the polling window. A 404 (no
 * statement can be made for the profile) says statements are not
 * available.
 */
export function useStatementDownload(kind: StatementExportRequest["kind"]) {
  const showToast = useToast();
  const { mutateAsync: exportStatement } = useStatementExport();
  const [preparingFormat, setPreparingFormat] =
    useState<StatementFormat | null>(null);

  const download = useCallback(
    async (month: string, format: StatementFormat) => {
      setPreparingFormat(format);
      showToast(copy.exports.preparing);
      try {
        const exportResult = await exportStatement({
          kind,
          format,
          ...monthDateRange(month),
        });
        if (exportResult.outcome === "ready") {
          showToast(copy.exports.ready);
          await shareExportedFile(exportResult.url, format);
        } else {
          showToast(copy.exports.notifyWhenReady);
        }
      } catch (thrownValue) {
        const error = toAppError(thrownValue);
        if (error.status === 404 || error.code === "NOT_FOUND") {
          showToast(copy.exports.unavailable);
        } else if (error.isNetworkError) {
          showToast(copy.states.offlineWrite);
        } else {
          showToast(copy.exports.failed);
        }
      } finally {
        setPreparingFormat(null);
      }
    },
    [exportStatement, kind, showToast],
  );

  return { download, preparingFormat };
}
