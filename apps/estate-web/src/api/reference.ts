import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type {
  Block,
  ReferenceNameRequest,
  ReferenceNameUpdate,
  ServiceChargeBand,
  ServiceChargeBandCreateRequest,
  Street,
} from "@/api/interfaces/settings";

/**
 * Reference data the unit, levy and announcement screens choose from:
 * streets, blocks and service-charge bands. Reads are open to roles with
 * People & units or Money; writes follow `x-roles` in the contract.
 */

const PREVIEW_STREETS: Street[] = [
  {
    id: "00000000-0000-4000-8000-0000000051a1",
    name: "Palm Avenue",
    units: 38,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000051a2",
    name: "Coconut Close",
    units: 26,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000051a3",
    name: "Hibiscus Way",
    units: 22,
    version: 1,
  },
];

const PREVIEW_BLOCKS: Block[] = [
  {
    id: "00000000-0000-4000-8000-0000000b10c1",
    name: "Block A",
    units: 8,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000b10c2",
    name: "Block B",
    units: 8,
    version: 1,
  },
];

const PREVIEW_SERVICE_CHARGE_BANDS: ServiceChargeBand[] = [
  {
    id: "00000000-0000-4000-8000-0000000ba4d1",
    name: "Standard",
    amountKobo: 7_500_000,
    period: "QUARTERLY",
    units: 70,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000ba4d2",
    name: "Large plot",
    amountKobo: 12_000_000,
    period: "QUARTERLY",
    units: 16,
    version: 1,
  },
];

function versionHeaders(version: number) {
  return { headers: { "If-Match": String(version) } };
}

function getStreetsApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(PREVIEW_STREETS);
  }
  return handleRequest<Street[]>(() => clientRequest().get("estate/streets"));
}

function createStreetApi(streetRequest: ReferenceNameRequest) {
  return handleRequest<Street>(() =>
    clientRequest().post("estate/streets", streetRequest),
  );
}

function updateStreetApi({
  id,
  version,
  ...streetRequest
}: ReferenceNameUpdate) {
  return handleRequest<Street>(() =>
    clientRequest(versionHeaders(version)).patch(
      `estate/streets/${encodeURIComponent(id)}`,
      streetRequest,
    ),
  );
}

function getBlocksApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(PREVIEW_BLOCKS);
  }
  return handleRequest<Block[]>(() => clientRequest().get("estate/blocks"));
}

function createBlockApi(blockRequest: ReferenceNameRequest) {
  return handleRequest<Block>(() =>
    clientRequest().post("estate/blocks", blockRequest),
  );
}

function updateBlockApi({ id, version, ...blockRequest }: ReferenceNameUpdate) {
  return handleRequest<Block>(() =>
    clientRequest(versionHeaders(version)).patch(
      `estate/blocks/${encodeURIComponent(id)}`,
      blockRequest,
    ),
  );
}

function getServiceChargeBandsApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(PREVIEW_SERVICE_CHARGE_BANDS);
  }
  return handleRequest<ServiceChargeBand[]>(() =>
    clientRequest().get("estate/service-charge-bands"),
  );
}

function createServiceChargeBandApi(
  bandRequest: ServiceChargeBandCreateRequest,
) {
  return handleRequest<ServiceChargeBand>(() =>
    clientRequest().post("estate/service-charge-bands", bandRequest),
  );
}

export {
  getStreetsApi,
  createStreetApi,
  updateStreetApi,
  getBlocksApi,
  createBlockApi,
  updateBlockApi,
  getServiceChargeBandsApi,
  createServiceChargeBandApi,
};
