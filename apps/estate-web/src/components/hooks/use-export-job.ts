import { useEffect, useRef, useState } from "react";
import type { ApiError } from "@/api/client/request";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import { createExportApi, getExportApi } from "@/api/exports";
import type { ExportCreateRequest, ExportJob } from "@/api/interfaces/exports";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";

const POLL_INTERVAL_MILLISECONDS = 3000;
/** How long the page waits for a file before leaving it to finish later. */
const FOREGROUND_WAIT_MILLISECONDS = 2 * 60 * 1000;

const KIND_NOT_AVAILABLE = "KIND_NOT_AVAILABLE";

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}

/** The words for a refused or failed export (estate SYSTEM_DESIGN 5.15, 14.1). */
function exportErrorMessage(error: ApiError): string {
  if (error.code === "EXPORT_TOO_LARGE") {
    return "That’s too much for one file. Narrow the dates and try again.";
  }
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  // A kind the platform does not build yet (levy lines, the estate
  // statement) is refused 422 on `kind` with the issue below.
  const isKindNotAvailable = error.details?.some(
    (errorDetail) =>
      errorDetail.field === "kind" && errorDetail.issue === KIND_NOT_AVAILABLE,
  );
  if (isKindNotAvailable) {
    return "This export isn’t available yet.";
  }
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "Exports aren’t available yet.";
  }
  return "We couldn’t prepare your file. Try again.";
}

/** The browser downloads the signed link through a temporary anchor. */
function downloadFile(fileUrl: string) {
  const downloadLink = document.createElement("a");
  downloadLink.href = fileUrl;
  downloadLink.rel = "noopener";
  downloadLink.download = "";
  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();
}

/**
 * Asks the platform for a file of the screen's current filters, waits for
 * it (polling every 3 s for up to 2 minutes) and downloads it:
 * `const exportJob = useExportJob(); exportJob.start({ kind, format, params })`.
 * One job at a time; the request carries its own idempotency key.
 */
export function useExportJob() {
  const [isExporting, setIsExporting] = useState(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  async function waitUntilSettled(startedJob: ExportJob): Promise<ExportJob> {
    let exportJob = startedJob;
    const waitEndsAt = Date.now() + FOREGROUND_WAIT_MILLISECONDS;
    while (
      (exportJob.status === "QUEUED" || exportJob.status === "RUNNING") &&
      Date.now() < waitEndsAt &&
      isMounted.current
    ) {
      await wait(POLL_INTERVAL_MILLISECONDS);
      const [polledJob, error] = await getExportApi(exportJob.id);
      // A failed poll is retried on the next turn.
      if (!error) {
        exportJob = polledJob;
      }
    }
    return exportJob;
  }

  async function start(exportRequest: ExportCreateRequest) {
    if (isExporting) {
      return;
    }
    setIsExporting(true);
    const [startedJob, error] = await createExportApi({
      ...exportRequest,
      idempotencyKey: crypto.randomUUID(),
    });
    if (error) {
      setIsExporting(false);
      NotifyError(exportErrorMessage(error));
      return;
    }
    if (startedJob.status !== "READY") {
      NotifySuccess("Preparing your file…");
    }
    const exportJob = await waitUntilSettled(startedJob);
    if (!isMounted.current) {
      return;
    }
    setIsExporting(false);

    if (exportJob.status === "READY" && exportJob.url) {
      downloadFile(exportJob.url);
      NotifySuccess("Your file is ready");
    } else if (exportJob.status === "READY" && IS_DESIGN_PREVIEW) {
      NotifySuccess("Your file is ready · the design preview has no file");
    } else if (
      exportJob.status === "QUEUED" ||
      exportJob.status === "RUNNING"
    ) {
      NotifyWarning(
        "Your file is taking longer than usual. Try again in a few minutes.",
      );
    } else {
      NotifyError("We couldn’t prepare your file. Try again.");
    }
  }

  return { start, isExporting };
}
