import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import { previewGateActivity, previewVisitDetail } from "./gate-preview";
import type {
  GateActivityQuery,
  GateActivityResponse,
  VisitDetail,
} from "@/api/interfaces/gate";

/** Rows a page of the gate log holds; the platform's default. */
export const GATE_ACTIVITY_PAGE_SIZE = 25;

/**
 * The gate log: every entry and refusal written by the gate phones, newest
 * first, with the tab counts and the day's figures. Gates roles
 * (`x-roles`). The console only reads it; a visit is never made or edited
 * here.
 */
function getGateActivityApi(gateActivityQuery: GateActivityQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewGateActivity(gateActivityQuery));
  }
  return handleRequest<GateActivityResponse>(() =>
    clientRequest().get("estate/gate-activity", {
      params: {
        tab: gateActivityQuery.tab,
        gateId: gateActivityQuery.gateId || undefined,
        unitId: gateActivityQuery.unitId || undefined,
        guardId: gateActivityQuery.guardId || undefined,
        date: gateActivityQuery.date || undefined,
        from: gateActivityQuery.from || undefined,
        to: gateActivityQuery.to || undefined,
        q: gateActivityQuery.search.trim() || undefined,
        page: gateActivityQuery.page,
        size: GATE_ACTIVITY_PAGE_SIZE,
      },
    }),
  );
}

/** One visit: who came, for whom, on which pass, and what happened to it. */
function getVisitApi({ visitId }: { visitId: string }) {
  if (IS_DESIGN_PREVIEW) {
    const previewResult = previewVisitDetail(visitId);
    return "error" in previewResult
      ? designPreviewError<VisitDetail>(previewResult.error)
      : designPreviewResponse(previewResult.data);
  }
  return handleRequest<VisitDetail>(() =>
    clientRequest().get(`estate/visits/${encodeURIComponent(visitId)}`),
  );
}

export { getGateActivityApi, getVisitApi };
