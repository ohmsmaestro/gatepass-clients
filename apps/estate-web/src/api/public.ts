import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type {
  EstateRequestCreateRequest,
  EstateRequestCreateResponse,
  PublicStatus,
} from "@/api/interfaces/public";

const NOT_ESTATE_SCOPED = { isEstateScoped: false };

/** The artboard's sample request (157 · Request received). */
const DESIGN_PREVIEW_ESTATE_REQUEST: EstateRequestCreateResponse = {
  reference: "EST-2291",
  callbackPhoneMasked: "+234 809 ••• 2200",
};

/** Files an estate access request; Gatepass checks it before any access. */
function createEstateRequestApi(estateRequest: EstateRequestCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(DESIGN_PREVIEW_ESTATE_REQUEST);
  }
  return handleRequest<EstateRequestCreateResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post(
      "public/estate-requests",
      estateRequest,
    ),
  );
}

/** The artboard's status (207 · Help & support): "checked 2:50 pm". */
const DESIGN_PREVIEW_STATUS: PublicStatus = {
  ok: true,
  components: [
    { key: "gate", name: "Gate checks", status: "OPERATIONAL" },
    { key: "payments", name: "Payments", status: "OPERATIONAL" },
    { key: "messaging", name: "SMS & WhatsApp", status: "OPERATIONAL" },
  ],
  checkedAt: "2026-12-24T13:50:00Z",
};

/** Whether Gatepass is working; needs no session. */
function getPublicStatusApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(DESIGN_PREVIEW_STATUS);
  }
  return handleRequest<PublicStatus>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).get("public/status"),
  );
}

export { createEstateRequestApi, getPublicStatusApi };
