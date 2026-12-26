import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation } from "@tanstack/react-query";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../api/landlordProfile";
import { shareDownloadedFile } from "./shareFile";
import { analytics } from "../analytics/analytics";

export type StatementExportRequest = Schema<"LandlordStatementExportRequest">;

/**
 * How a statement export ended: the file is `ready` at a short-lived link,
 * or it is still being prepared after the polling window (`pending`) and
 * the platform announces it with a notification when it is done.
 */
export type StatementExportResult =
  { outcome: "ready"; url: string } | { outcome: "pending" };

const POLL_INTERVAL_MILLISECONDS = 1_500;
const MAXIMUM_POLL_COUNT = 8;

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/**
 * `POST /landlord/statements/export`, then `GET /landlord/exports/{id}`
 * until the file is ready (about twelve seconds at most). Serves "Export"
 * on 128, "PDF" / "CSV" on 133 and "Download statement" on 135 (TICKETS
 * LND-184). Throws when the job fails (`FAILED`, `EXPORT_FAILED`) or its
 * file has expired. Never retried automatically.
 */
export function useStatementExport() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    onSuccess(_exportResult, exportRequest) {
      // The platform took the job; the file follows now or by notification.
      analytics.track("lnd_statement_exported", {
        kind: exportRequest.kind,
        format: exportRequest.format,
      });
    },
    mutationFn: async (
      exportRequest: StatementExportRequest,
    ): Promise<StatementExportResult> => {
      const header = requireLandlordProfileHeader(landlordProfileId);
      const { data: exportJob } = await apiClient.POST(
        "/landlord/statements/export",
        { params: { header }, body: exportRequest },
      );
      if (!exportJob) {
        throw new Error("The export answer was empty.");
      }
      for (let pollCount = 0; pollCount < MAXIMUM_POLL_COUNT; pollCount += 1) {
        const { data: currentJob } = await apiClient.GET(
          "/landlord/exports/{id}",
          { params: { header, path: { id: exportJob.id } } },
        );
        if (
          currentJob?.status === "FAILED" ||
          currentJob?.status === "EXPIRED"
        ) {
          throw new Error("The statement could not be prepared.");
        }
        // `url` is the 5-minute signed link of a `READY` job.
        if (currentJob?.status === "READY" && currentJob.url) {
          return { outcome: "ready", url: currentJob.url };
        }
        await wait(POLL_INTERVAL_MILLISECONDS);
      }
      return { outcome: "pending" };
    },
  });
}

/**
 * Hands a prepared statement to the system share sheet: the file is
 * downloaded into the app's cache first, so the sheet carries the PDF or
 * CSV itself and not a link that expires in five minutes.
 */
export function shareExportedFile(
  url: string,
  format: StatementExportRequest["format"],
): Promise<void> {
  return shareDownloadedFile({
    url,
    format,
    fallbackName: "gatepass-statement",
  });
}

/** `YYYY-MM-DD` of the first and last day of a `YYYY-MM` month. */
export function monthDateRange(month: string): { from: string; to: string } {
  const [yearText = "", monthText = ""] = month.split("-");
  const year = Number(yearText);
  const monthNumber = Number(monthText);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    from: `${month}-01`,
    to: `${month}-${String(lastDay).padStart(2, "0")}`,
  };
}
