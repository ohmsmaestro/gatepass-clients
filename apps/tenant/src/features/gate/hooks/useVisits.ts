import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Linking } from "react-native";
import { analytics } from "../../../lib/analytics";
import { copy } from "../../../copy/en";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type VisitExportFormat,
  fetchExportJob,
  fetchVisitPage,
  startVisitExport,
} from "../api/gateApi";
import { type VisitFilter, categoryForFilter } from "../model/visitLogView";

/**
 * One filter of the visit log: `GET /tenant/visits?category=`, 25 per
 * page, with the week's totals on every page.
 */
export function useVisits(filter: VisitFilter) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const category = categoryForFilter(filter);
  return useInfiniteQuery({
    queryKey: queryKeys.visits(activeTenancyId ?? "", category ?? "ALL"),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.visits,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchVisitPage(apiClient, category, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

const EXPORT_POLL_MILLISECONDS = 2_000;
const EXPORT_POLL_LIMIT = 30;

/**
 * "Download log": starts `POST /tenant/visits/export`, polls
 * `GET /tenant/exports/{id}` until the file is ready and opens it. Says
 * "Preparing your log…" at the start and "Couldn't prepare the log. Try
 * again." when it fails or takes longer than a minute.
 */
export function useVisitExport() {
  const apiClient = useApiClient();
  const showToast = useToast();
  const [isPreparing, setPreparing] = useState(false);
  const isMounted = useRef(true);
  useEffect(
    () => () => {
      isMounted.current = false;
    },
    [],
  );

  async function prepare(format: VisitExportFormat): Promise<void> {
    const exportJobId = await startVisitExport(apiClient, format);
    for (let attempt = 0; attempt < EXPORT_POLL_LIMIT; attempt += 1) {
      const exportJob = await fetchExportJob(apiClient, exportJobId);
      if (exportJob.status === "READY" && exportJob.url) {
        if (isMounted.current) {
          await Linking.openURL(exportJob.url);
        }
        return;
      }
      if (exportJob.status === "FAILED" || exportJob.status === "EXPIRED") {
        break;
      }
      if (!isMounted.current) {
        return;
      }
      await new Promise((resolve) =>
        setTimeout(resolve, EXPORT_POLL_MILLISECONDS),
      );
    }
    throw new Error("The export was not ready in time.");
  }

  function startExport(format: VisitExportFormat) {
    if (isPreparing) {
      return;
    }
    setPreparing(true);
    analytics.track("visit_log_exported", { format });
    showToast(copy.gate.visitLog.exportPreparing);
    prepare(format)
      .catch(() => showToast(copy.gate.visitLog.exportFailed))
      .finally(() => {
        if (isMounted.current) {
          setPreparing(false);
        }
      });
  }

  return { startExport, isPreparing };
}
