import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import {
  previewMonthlyReport,
  previewSaveScheduledReports,
  previewScheduledReports,
} from "./reports-preview";
import type { MonthlyReport, ScheduledReport } from "@/api/interfaces/reports";

/**
 * The estate's figures for one calendar month in estate time (`YYYY-MM`).
 * Gates & incidents or Money roles; each section follows the caller's
 * areas. Nothing here holds a rent amount.
 */
function getMonthlyReportApi({ month }: { month: string }) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewMonthlyReport(month));
  }
  return handleRequest<MonthlyReport>(() =>
    clientRequest().get("estate/reports/monthly", { params: { month } }),
  );
}

/**
 * The two emailed reports: whether each is on and who receives it.
 * Any role reads them; only an estate manager saves (`x-roles`).
 */
function getScheduledReportsApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewScheduledReports());
  }
  return handleRequest<ScheduledReport[]>(() =>
    clientRequest().get("estate/scheduled-reports"),
  );
}

/**
 * Replaces the types sent (the others are kept); the console only ever
 * changes `enabled`. A report cannot be switched on without a recipient.
 */
function saveScheduledReportsApi(scheduledReports: ScheduledReport[]) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewSaveScheduledReports(scheduledReports));
  }
  return handleRequest<ScheduledReport[]>(() =>
    clientRequest().put("estate/scheduled-reports", scheduledReports),
  );
}

export { getMonthlyReportApi, getScheduledReportsApi, saveScheduledReportsApi };
