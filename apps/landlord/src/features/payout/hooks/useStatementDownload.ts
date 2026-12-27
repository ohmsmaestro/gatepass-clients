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
import {
  statementExportErrorMessage,
  statementReadyMessage,
} from "../../../shared/exports/statementExportMessages";

export type StatementFormat = StatementExportRequest["format"];

/**
 * A statement of one `YYYY-MM` month, for "PDF" / "CSV" on 133
 * (`LANDLORD_STATEMENT`) and "Download statement" on 135
 * (`SETTLEMENT_STATEMENT`) (TICKETS LND-184). It says "Preparing your
 * statement…", then "Statement ready" and opens the share sheet with the
 * file, or says it will be announced by a
 * notification when it takes longer than the polling window. A 404 (no
 * statement can be made for the profile) says statements are not
 * available. With `wantsEmailCopy` the platform also emails the file to
 * the person's own address.
 */
export function useStatementDownload(kind: StatementExportRequest["kind"]) {
  const showToast = useToast();
  const { mutateAsync: exportStatement } = useStatementExport();
  const [preparingFormat, setPreparingFormat] =
    useState<StatementFormat | null>(null);
  const [wantsEmailCopy, setWantsEmailCopy] = useState(false);

  const download = useCallback(
    async (month: string, format: StatementFormat) => {
      setPreparingFormat(format);
      showToast(copy.exports.preparing);
      try {
        const exportResult = await exportStatement({
          kind,
          format,
          ...monthDateRange(month),
          ...(wantsEmailCopy ? { emailCopy: true } : {}),
        });
        if (exportResult.outcome === "ready") {
          showToast(statementReadyMessage(wantsEmailCopy));
          await shareExportedFile(exportResult.url, format);
        } else {
          showToast(copy.exports.notifyWhenReady);
        }
      } catch (thrownValue) {
        showToast(statementExportErrorMessage(toAppError(thrownValue)));
      } finally {
        setPreparingFormat(null);
      }
    },
    [exportStatement, kind, showToast, wantsEmailCopy],
  );

  return { download, preparingFormat, wantsEmailCopy, setWantsEmailCopy };
}
