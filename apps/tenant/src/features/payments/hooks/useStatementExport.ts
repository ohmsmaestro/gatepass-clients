import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { queryKeys } from "../../../data/keys";
import { analytics } from "../../../lib/analytics";
import { toAppError } from "../../../lib/errors";
import {
  type StatementExportRequest,
  fetchExportJob,
  fetchFileUrl,
  requestStatementExport,
} from "../api/paymentsApi";

const EXPORT_POLL_MILLISECONDS = 2_000;

/**
 * "Export" of 40: `POST /tenant/statements/export` starts the job and
 * `GET /tenant/exports/{id}` is read every 2 seconds until the file is
 * ready or the job failed. `fileUrl` is the short-lived link to open.
 * With `emailCopy` the platform also emails the file to the person's own
 * address.
 */
export function useStatementExport() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const [exportId, setExportId] = useState<string | null>(null);

  const startExport = useMutation({
    mutationFn: (request: StatementExportRequest) =>
      requestStatementExport(apiClient, request),
    onSuccess(startedExportId, request) {
      setExportId(startedExportId);
      analytics.track("statement_exported", { format: request.format });
    },
  });

  const jobQuery = useQuery({
    queryKey: queryKeys.exportJob(activeTenancyId ?? "", exportId ?? ""),
    enabled: activeTenancyId !== null && exportId !== null,
    staleTime: 0,
    async queryFn() {
      const exportJob = await fetchExportJob(apiClient, exportId ?? "");
      if (exportJob.status !== "READY") {
        return { status: exportJob.status, fileUrl: undefined };
      }
      const fileUrl =
        exportJob.url ??
        (exportJob.fileId === undefined
          ? undefined
          : await fetchFileUrl(apiClient, exportJob.fileId));
      return { status: exportJob.status, fileUrl };
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === undefined || status === "QUEUED" || status === "RUNNING"
        ? EXPORT_POLL_MILLISECONDS
        : false;
    },
  });

  const status = jobQuery.data?.status;
  const hasFailed =
    startExport.isError ||
    jobQuery.isError ||
    status === "FAILED" ||
    status === "EXPIRED" ||
    (status === "READY" && jobQuery.data?.fileUrl === undefined);

  return {
    start: (request: StatementExportRequest) => {
      setExportId(null);
      startExport.mutate(request);
    },
    /** The job is queued or running. */
    isPreparing:
      !hasFailed &&
      (startExport.isPending || (exportId !== null && status !== "READY")),
    hasFailed,
    /**
     * Why the emailed copy was refused (`emailCopy`: `NO_EMAIL_ADDRESS` or
     * `EMAIL_UNDELIVERABLE`), when that is what stopped the export.
     */
    emailCopyIssue: startExport.isError
      ? toAppError(startExport.error).fieldIssue("emailCopy")
      : undefined,
    /** Set once the file can be opened. */
    fileUrl: hasFailed ? undefined : jobQuery.data?.fileUrl,
    /** Forgets the job, so the sheet starts clean next time. */
    reset: () => {
      setExportId(null);
      startExport.reset();
    },
  };
}
