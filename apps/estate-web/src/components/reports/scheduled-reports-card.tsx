/** 198 · Reports (WebReports.dc.html): "Scheduled reports". */
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useEffect, useState } from "react";
import type {
  ScheduledReport,
  ScheduledReportType,
} from "@/api/interfaces/reports";
import { getScheduledReportsApi, saveScheduledReportsApi } from "@/api/reports";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { NotifyError } from "@/components/toast/toast";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import AuthContext from "@/context/auth-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { joinWithAnd } from "@/utils/functions/people";
import { track } from "@/utils/functions/track";

const REPORT_COPY: Record<
  ScheduledReportType,
  { title: string; schedule: string }
> = {
  MONTHLY_REPORT: { title: "Monthly report", schedule: "1st of the month" },
  DAILY_SECURITY_SUMMARY: {
    title: "Daily security summary",
    schedule: "7 am",
  },
};

/** "RA chair and you": the signed-in person is named last, as "you". */
function recipientsText(
  scheduledReport: ScheduledReport,
  signedInUserId: string | undefined,
): string {
  const otherNames: string[] = [];
  let includesSignedInUser = false;
  for (const recipient of scheduledReport.recipients) {
    if (signedInUserId && recipient.userId === signedInUserId) {
      includesSignedInUser = true;
    } else {
      otherNames.push(recipient.name || recipient.email);
    }
  }
  const names = includesSignedInUser ? [...otherNames, "you"] : otherNames;
  return names.length > 0 ? joinWithAnd(names) : "no one yet";
}

/**
 * The two reports the platform emails: the monthly report on the 1st and
 * the daily security summary at 7 am, each with who receives it and a
 * switch. Every role reads them; only an estate manager may change a
 * switch, so it is disabled for the others (estate PRD 6.12). A switch
 * changes at once and goes back if the platform refuses (a report with
 * no recipient cannot be switched on).
 * The recipients are read-only here.
 */
const ScheduledReportsCard = () => {
  const { user, membership } = AuthContext.useContainer();
  const canEdit = membership?.role === "ESTATE_MANAGER";
  const scheduledRequest = useFetcher(getScheduledReportsApi, {});
  const [scheduledReports, setScheduledReports] = useState<
    ScheduledReport[] | null
  >(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadedReports = scheduledRequest.response;
  useEffect(() => {
    if (loadedReports) {
      setScheduledReports(loadedReports);
    }
  }, [loadedReports]);

  async function switchReport(reportType: ScheduledReportType, isOn: boolean) {
    if (!scheduledReports || isSaving) {
      return;
    }
    const previousReports = scheduledReports;
    const changedReports = scheduledReports.map((scheduledReport) =>
      scheduledReport.type === reportType
        ? { ...scheduledReport, enabled: isOn }
        : scheduledReport,
    );
    setScheduledReports(changedReports);
    setIsSaving(true);
    // The platform replaces only the types sent: the switched one.
    const [savedReports, error] = await saveScheduledReportsApi(
      changedReports.filter(
        (scheduledReport) => scheduledReport.type === reportType,
      ),
    );
    setIsSaving(false);
    if (error) {
      setScheduledReports(previousReports);
      NotifyError(
        isAccessDeniedError(error)
          ? NO_PERMISSION_MESSAGE
          : error.code === "VALIDATION_FAILED" && isOn
            ? "This report has no one to send it to yet, so it can’t be switched on."
            : "We couldn’t change that report. Try again.",
      );
      return;
    }
    track("scheduled_report_toggled", { type: reportType, enabled: isOn });
    // The answer may hold only the types sent; the others keep their rows.
    setScheduledReports(
      changedReports.map(
        (scheduledReport) =>
          savedReports.find(
            (savedReport) => savedReport.type === scheduledReport.type,
          ) ?? scheduledReport,
      ),
    );
  }

  const { error } = scheduledRequest;

  return (
    <Card>
      <CardHeader title="Scheduled reports" />
      {error?.status === 404 ? (
        <EmptyState title="Scheduled reports aren’t available yet" />
      ) : error ? (
        <ErrorState
          message={
            isAccessDeniedError(error)
              ? NO_PERMISSION_MESSAGE
              : "We couldn’t load the scheduled reports."
          }
          onRetry={() => void scheduledRequest.makeRequest()}
          traceId={error.traceId}
        />
      ) : scheduledReports === null ? (
        <SkeletonRows rows={2} label="Loading the scheduled reports" />
      ) : scheduledReports.length === 0 ? (
        <EmptyState title="No scheduled reports" />
      ) : (
        <ul className="space-y-4">
          {scheduledReports.map((scheduledReport) => {
            const reportCopy = REPORT_COPY[scheduledReport.type];
            const titleId = `scheduled-report-${scheduledReport.type}-title`;
            const descriptionId = `scheduled-report-${scheduledReport.type}-description`;
            return (
              <li
                key={scheduledReport.type}
                className="flex items-center gap-3"
              >
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-line-soft text-content-secondary"
                >
                  <EnvelopeIcon className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    id={titleId}
                    className="text-base font-semibold text-content"
                  >
                    {reportCopy.title}
                  </p>
                  <p
                    id={descriptionId}
                    className="truncate text-sm text-content-secondary"
                  >
                    {reportCopy.schedule} ·{" "}
                    {recipientsText(scheduledReport, user?.id)}
                  </p>
                </div>
                <Switch
                  isOn={scheduledReport.enabled}
                  onChange={(isOn) =>
                    void switchReport(scheduledReport.type, isOn)
                  }
                  labelledBy={titleId}
                  describedBy={descriptionId}
                  disabled={!canEdit}
                />
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
};

export default ScheduledReportsCard;
