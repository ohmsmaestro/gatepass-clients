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

/* Design preview: six streets ("86 units on 6 streets", 181 · Houses &
   units). The artboards name Palm Avenue, Oak Close and Cedar Road. */

function previewStreet(
  streetNumber: number,
  name: string,
  units: number,
): Street {
  return {
    id: `00000000-0000-4000-8000-0000000051a${streetNumber}`,
    name,
    units,
    version: 1,
  };
}

const PREVIEW_STREETS: Street[] = [
  previewStreet(1, "Palm Avenue", 24),
  previewStreet(2, "Oak Close", 34),
  previewStreet(3, "Cedar Road", 10),
  previewStreet(4, "Coconut Close", 8),
  previewStreet(5, "Hibiscus Way", 6),
  previewStreet(6, "Mango Drive", 4),
];

function previewBlock(blockLetter: string, blockNumber: number): Block {
  return {
    id: `00000000-0000-4000-8000-0000000b10c${blockNumber}`,
    name: `Block ${blockLetter}`,
    units: 8,
    version: 1,
  };
}

const PREVIEW_BLOCKS: Block[] = [
  previewBlock("A", 1),
  previewBlock("B", 2),
  previewBlock("C", 3),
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

function sameName(firstName: string, secondName: string): boolean {
  return firstName.trim().toLowerCase() === secondName.trim().toLowerCase();
}

/** Design preview: the street with this name, added when it is new. */
export function previewStreetNamed(streetName: string): Street {
  const existingStreet = PREVIEW_STREETS.find((street) =>
    sameName(street.name, streetName),
  );
  if (existingStreet) {
    return existingStreet;
  }
  const addedStreet = previewStreet(
    PREVIEW_STREETS.length + 1,
    streetName.trim(),
    0,
  );
  PREVIEW_STREETS.push(addedStreet);
  return addedStreet;
}

/** Design preview: the block with this name, added when it is new. */
export function previewBlockNamed(blockName: string): Block {
  const existingBlock = PREVIEW_BLOCKS.find((block) =>
    sameName(block.name, blockName),
  );
  if (existingBlock) {
    return existingBlock;
  }
  const addedBlock: Block = {
    id: `00000000-0000-4000-8000-0000000b10c${PREVIEW_BLOCKS.length + 1}`,
    name: blockName.trim(),
    units: 0,
    version: 1,
  };
  PREVIEW_BLOCKS.push(addedBlock);
  return addedBlock;
}

export function findPreviewStreet(streetId: string): Street | undefined {
  return PREVIEW_STREETS.find((street) => street.id === streetId);
}

export function findPreviewBand(bandId: string): ServiceChargeBand | undefined {
  return PREVIEW_SERVICE_CHARGE_BANDS.find((band) => band.id === bandId);
}

function versionHeaders(version: number) {
  return { headers: { "If-Match": String(version) } };
}

function getStreetsApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse([...PREVIEW_STREETS]);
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
    return designPreviewResponse([...PREVIEW_BLOCKS]);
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
