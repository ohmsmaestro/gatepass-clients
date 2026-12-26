import { todayDayKey } from "@gatepass/core";
import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type {
  Bank,
  EstateProfile,
  EstateProfileUpdate,
  EstateRulesDocument,
  EstateRulesDocumentRequest,
  Gate,
  GateCreateRequest,
  GateUpdate,
  SettlementAccountRequest,
  SettlementAccountResolveResponse,
  SettlementAccountResponse,
  SetupCallRequest,
  SetupCallRequestCreate,
  TrainingRequest,
  TrainingRequestCreate,
  VisitorRules,
  VisitorRulesUpdate,
} from "@/api/interfaces/settings";

const PREVIEW_RULES_LINK = "about:blank";

/** `If-Match` carries the `version` the form was loaded with. */
function versionHeaders(version: number) {
  return { headers: { "If-Match": String(version) } };
}

/* ------------------------------------------------------------------ */
/* Design preview: the artboards' data, kept in memory so a saved      */
/* change shows on the page that made it.                              */
/* ------------------------------------------------------------------ */

const STALE_VERSION_ERROR = {
  status: 409,
  code: "CONFLICT_STALE_VERSION",
  message: "The resource was changed by someone else.",
};

let previewProfile: EstateProfile = {
  id: "00000000-0000-4000-8000-0000000000e1",
  code: "PLM",
  name: "Palm Estate",
  associationName: "Palm Estate RA",
  address: "Palm Avenue, Lekki Phase 1, Lagos",
  rcNumber: "RC 1849302",
  area: "Lekki Phase 1",
  state: "Lagos",
  timezone: "Africa/Lagos",
  status: "ACTIVE",
  version: 3,
  rulesDocument: {
    title: "Palm Estate RA house rules, 2026",
    updatedAt: "2026-01-12T10:00:00+01:00",
    downloadUrl: PREVIEW_RULES_LINK,
  },
};

let previewSettlementAccount: SettlementAccountResponse = {
  account: {
    bankCode: "057",
    bankName: "Zenith Bank",
    last4: "2210",
    accountName: "Palm Estate RA",
    nameMatch: "MATCH",
    status: "VERIFIED",
    activeFrom: "2026-03-02T09:00:00+01:00",
  },
  hold: null,
};

const PREVIEW_BANKS: Bank[] = [
  { code: "044", name: "Access Bank", kind: "COMMERCIAL" },
  { code: "011", name: "First Bank", kind: "COMMERCIAL" },
  { code: "058", name: "GTBank", kind: "COMMERCIAL" },
  { code: "033", name: "UBA", kind: "COMMERCIAL" },
  { code: "057", name: "Zenith Bank", kind: "COMMERCIAL" },
];

/** Design preview: an account number that starts with this is "not found". */
const PREVIEW_UNKNOWN_ACCOUNT_PREFIX = "000";
/** Design preview: an account number that starts with this has another name. */
const PREVIEW_MISMATCH_ACCOUNT_PREFIX = "999";

const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];

/** What the artboards draw on a gate phone card (172 · Guards & gates). */
interface PreviewGatePhone {
  model: string;
  enrolledOn: string;
  online: boolean;
  batteryPct: number;
  /** Estate clock time of the last sync today: "14:20". */
  lastSyncClock: string;
  pendingEvents: number;
  currentGuard: Gate["currentGuard"];
}

function previewGateId(gateNumber: number): string {
  return `00000000-0000-4000-8000-00000000a00${gateNumber}`;
}

function previewGate(
  gateNumber: number,
  gateFields: Pick<
    Gate,
    "name" | "descriptor" | "tag" | "traffic" | "open24h" | "openHours"
  >,
  gatePhone: PreviewGatePhone | null,
): Gate {
  return {
    id: previewGateId(gateNumber),
    ...gateFields,
    opensAt: gateFields.open24h ? null : "06:00",
    closesAt: gateFields.open24h ? null : "22:00",
    openDays: EVERY_DAY,
    directionsNote: null,
    status: "ACTIVE",
    device: gatePhone
      ? {
          id: `00000000-0000-4000-8000-00000000d00${gateNumber}`,
          model: gatePhone.model,
          enrolledOn: gatePhone.enrolledOn,
          online: gatePhone.online,
          batteryPct: gatePhone.batteryPct,
          lastSyncAt: `${todayDayKey()}T${gatePhone.lastSyncClock}:00+01:00`,
          pendingEvents: gatePhone.pendingEvents,
        }
      : null,
    currentGuard: gatePhone?.currentGuard ?? null,
    version: 1,
  };
}

let previewGates: Gate[] = [
  previewGate(
    1,
    {
      name: "Gate 1",
      descriptor: "Main entrance",
      tag: "G1",
      traffic: "VEHICLES_AND_PEOPLE",
      open24h: true,
      openHours: "24 hours",
    },
    {
      model: "Tecno Spark 20",
      enrolledOn: "2026-03-02",
      online: true,
      batteryPct: 86,
      lastSyncClock: "14:20",
      pendingEvents: 0,
      currentGuard: {
        id: "00000000-0000-4000-8000-000000006001",
        name: "Musa Abubakar",
      },
    },
  ),
  previewGate(
    2,
    {
      name: "Gate 2",
      descriptor: "Back road",
      tag: "G2",
      traffic: "VEHICLES",
      open24h: false,
      openHours: "6 am – 10 pm",
    },
    {
      model: "Samsung A15",
      enrolledOn: "2026-03-02",
      online: false,
      batteryPct: 41,
      lastSyncClock: "13:52",
      pendingEvents: 4,
      currentGuard: {
        id: "00000000-0000-4000-8000-000000006002",
        name: "Ibrahim Sule",
      },
    },
  ),
  previewGate(
    3,
    {
      name: "Walk gate",
      descriptor: null,
      tag: "WG",
      traffic: "PEOPLE_ONLY",
      open24h: false,
      openHours: "6 am – 10 pm",
    },
    {
      model: "Tecno Spark 20",
      enrolledOn: "2026-04-09",
      online: true,
      batteryPct: 63,
      lastSyncClock: "14:19",
      pendingEvents: 0,
      currentGuard: {
        id: "00000000-0000-4000-8000-000000006003",
        name: "Grace Okon",
      },
    },
  ),
];

/** Design preview: the gates as they stand, for the guards preview (172–177). */
export function readPreviewGates(): Gate[] {
  return previewGates;
}

/**
 * Design preview: a gate's phone is revoked (`null`) or a new one is
 * enrolled, so the gate cards and Settings → Estate & gates agree.
 */
export function setPreviewGateDevice(
  gateId: string,
  device: Gate["device"],
): void {
  previewGates = previewGates.map((gate) =>
    gate.id === gateId
      ? {
          ...gate,
          device,
          currentGuard: device ? gate.currentGuard : null,
        }
      : gate,
  );
}

let previewVisitorRules: VisitorRules = {
  askResidentForWalkIns: true,
  photoEveryWalkIn: true,
  idRequiredForWalkIns: true,
  acceptedIdTypes: ["NIN_SLIP", "DRIVERS_LICENCE", "VOTERS_CARD"],
  longestGuestPassHours: 72,
  guestsPerEvent: 40,
  deliveryLimitMinutes: 15,
  walkInLimitMinutes: 60,
  residentsCanAddStaff: true,
  quietFrom: "23:00",
  quietTo: "05:00",
  visitRetentionMonths: 24,
  gatePhotoRetentionDays: 30,
  version: 5,
  options: {
    longestGuestPassHours: [24, 48, 72, 168],
    guestsPerEvent: [10, 20, 40, 60, 100],
    deliveryLimitMinutes: [10, 15, 20, 30],
    walkInLimitMinutes: [30, 60, 120],
    visitRetentionMonths: [12, 24, 36],
    acceptedIdTypes: ["NIN_SLIP", "DRIVERS_LICENCE", "VOTERS_CARD"],
  },
};

/** "06:00" and "22:00" → "6 am – 10 pm", as the platform writes `openHours`. */
function previewOpenHours(gateRequest: {
  open24h?: boolean;
  opensAt?: string | null;
  closesAt?: string | null;
}): string {
  if (gateRequest.open24h || !gateRequest.opensAt || !gateRequest.closesAt) {
    return "24 hours";
  }
  const clockLabel = (localTime: string) => {
    const [hourText = "0", minuteText = "00"] = localTime.split(":");
    const hour = Number(hourText);
    const hourOnClock = hour % 12 === 0 ? 12 : hour % 12;
    const minutes = minuteText === "00" ? "" : `:${minuteText}`;
    return `${hourOnClock}${minutes} ${hour < 12 ? "am" : "pm"}`;
  };
  return `${clockLabel(gateRequest.opensAt)} – ${clockLabel(gateRequest.closesAt)}`;
}

function isPreviewGateNameTaken(gateName: string, exceptGateId?: string) {
  return previewGates.some(
    (gate) =>
      gate.id !== exceptGateId &&
      gate.name.trim().toLowerCase() === gateName.trim().toLowerCase(),
  );
}

const PREVIEW_GATE_NAME_TAKEN_ERROR = {
  status: 409,
  code: "GATE_NAME_TAKEN",
  message: "A gate with this name already exists.",
};

/* ------------------------------------------------------------------ */
/* Endpoint functions                                                  */
/* ------------------------------------------------------------------ */

/** "Book a setup call" on 159 · Let's set up Palm Estate. */
function createSetupCallRequestApi(setupCallRequest: SetupCallRequestCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<SetupCallRequest>({
      id: "00000000-0000-4000-8000-0000000000c1",
      kind: "SETUP_CALL",
      status: "REQUESTED",
      createdAt: new Date().toISOString(),
    });
  }
  return handleRequest<SetupCallRequest>(() =>
    clientRequest().post("estate/setup-call-requests", setupCallRequest),
  );
}

/** Design preview: a second booking is refused, as the platform refuses it. */
let hasPreviewTrainingRequest = false;

/** "Book on-site training" on 207 · Help & support. */
function createTrainingRequestApi(trainingRequest: TrainingRequestCreate) {
  if (IS_DESIGN_PREVIEW) {
    if (hasPreviewTrainingRequest) {
      return designPreviewError<TrainingRequest>({
        status: 409,
        code: "TRAINING_ALREADY_REQUESTED",
        message:
          "You already asked for on-site training. We will call you to book it.",
      });
    }
    hasPreviewTrainingRequest = true;
    return designPreviewResponse<TrainingRequest>({
      id: "00000000-0000-4000-8000-0000000000c2",
      status: "REQUESTED",
    });
  }
  return handleRequest<TrainingRequest>(() =>
    clientRequest().post("estate/training-requests", trainingRequest),
  );
}

function getEstateProfileApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewProfile);
  }
  return handleRequest<EstateProfile>(() =>
    clientRequest().get("estate/profile"),
  );
}

function updateEstateProfileApi({
  version,
  ...profileRequest
}: EstateProfileUpdate) {
  if (IS_DESIGN_PREVIEW) {
    if (version !== previewProfile.version) {
      return designPreviewError<EstateProfile>(STALE_VERSION_ERROR);
    }
    previewProfile = {
      ...previewProfile,
      ...profileRequest,
      rcNumber: profileRequest.rcNumber ?? null,
      version: version + 1,
    };
    return designPreviewResponse(previewProfile);
  }
  return handleRequest<EstateProfile>(() =>
    clientRequest(versionHeaders(version)).put(
      "estate/profile",
      profileRequest,
    ),
  );
}

/** Estate managers only (`x-roles`). */
/**
 * Publishes or replaces the estate rules document (estate managers only).
 * The PDF is uploaded first with the purpose `ESTATE_RULES`
 * (`uploadFileApi`); this names the stored file and its title.
 * `VALIDATION_FAILED` on `fileId` (`FILE_NOT_USABLE`) or `title`.
 */
function putRulesDocumentApi(rulesDocumentRequest: EstateRulesDocumentRequest) {
  if (IS_DESIGN_PREVIEW) {
    const rulesDocument: EstateRulesDocument = {
      title: rulesDocumentRequest.title,
      updatedAt: new Date().toISOString(),
      downloadUrl: PREVIEW_RULES_LINK,
    };
    previewProfile = { ...previewProfile, rulesDocument };
    return designPreviewResponse(rulesDocument);
  }
  return handleRequest<EstateRulesDocument>(() =>
    clientRequest().put("estate/rules-document", rulesDocumentRequest),
  );
}

/** Takes the estate rules document down; answers 204 whether one was there or not. */
function deleteRulesDocumentApi() {
  if (IS_DESIGN_PREVIEW) {
    previewProfile = { ...previewProfile, rulesDocument: undefined };
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest().delete("estate/rules-document"),
  );
}

function getSettlementAccountApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewSettlementAccount);
  }
  return handleRequest<SettlementAccountResponse>(() =>
    clientRequest().get("estate/settlement-account"),
  );
}

function getBanksApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(PREVIEW_BANKS);
  }
  return handleRequest<Bank[]>(() => clientRequest().get("estate/banks"));
}

/** Looks up the account name at the bank before the account is saved. */
function resolveSettlementAccountApi(accountRequest: SettlementAccountRequest) {
  if (IS_DESIGN_PREVIEW) {
    if (
      accountRequest.accountNumber.startsWith(PREVIEW_UNKNOWN_ACCOUNT_PREFIX)
    ) {
      return designPreviewError<SettlementAccountResolveResponse>({
        status: 404,
        code: "ACCOUNT_NOT_FOUND",
        message: "No account with that number at this bank.",
      });
    }
    const isMismatch = accountRequest.accountNumber.startsWith(
      PREVIEW_MISMATCH_ACCOUNT_PREFIX,
    );
    return designPreviewResponse<SettlementAccountResolveResponse>({
      accountName: isMismatch ? "LEKKI GARDENS LTD" : "PALM ESTATE RA",
      nameMatch: isMismatch ? "MISMATCH" : "MATCH",
    });
  }
  return handleRequest<SettlementAccountResolveResponse>(() =>
    clientRequest().post("estate/settlement-account/resolve", accountRequest),
  );
}

function updateSettlementAccountApi(accountRequest: SettlementAccountRequest) {
  if (IS_DESIGN_PREVIEW) {
    const bank = PREVIEW_BANKS.find(
      (previewBank) => previewBank.code === accountRequest.bankCode,
    );
    const holdStart = new Date();
    previewSettlementAccount = {
      account: {
        bankCode: accountRequest.bankCode,
        bankName: bank?.name ?? "Bank",
        last4: accountRequest.accountNumber.slice(-4),
        accountName: "Palm Estate RA",
        nameMatch: "MATCH",
        status: "VERIFIED",
        activeFrom: holdStart.toISOString(),
      },
      hold: {
        reason: "PAYOUT_ACCOUNT_CHANGE",
        startsAt: holdStart.toISOString(),
        endsAt: new Date(
          holdStart.getTime() + 24 * 60 * 60 * 1000,
        ).toISOString(),
      },
    };
    return designPreviewResponse(previewSettlementAccount);
  }
  return handleRequest<SettlementAccountResponse>(() =>
    clientRequest().put("estate/settlement-account", accountRequest),
  );
}

function getGatesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewGates);
  }
  return handleRequest<Gate[]>(() => clientRequest().get("estate/gates"));
}

function createGateApi(gateRequest: GateCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    if (isPreviewGateNameTaken(gateRequest.name)) {
      return designPreviewError<Gate>(PREVIEW_GATE_NAME_TAKEN_ERROR);
    }
    const createdGate: Gate = {
      ...previewGate(
        previewGates.length + 1,
        {
          name: gateRequest.name,
          descriptor: gateRequest.descriptor ?? null,
          tag: gateRequest.name.slice(0, 2).toUpperCase(),
          traffic: gateRequest.traffic,
          open24h: gateRequest.open24h,
          openHours: previewOpenHours(gateRequest),
        },
        null,
      ),
      opensAt: gateRequest.opensAt ?? null,
      closesAt: gateRequest.closesAt ?? null,
      openDays: gateRequest.openDays ?? EVERY_DAY,
    };
    previewGates = [...previewGates, createdGate];
    return designPreviewResponse(createdGate);
  }
  return handleRequest<Gate>(() =>
    clientRequest().post("estate/gates", gateRequest),
  );
}

function updateGateApi({ gateId, version, ...gateRequest }: GateUpdate) {
  if (IS_DESIGN_PREVIEW) {
    const currentGate = previewGates.find((gate) => gate.id === gateId);
    if (!currentGate) {
      return designPreviewError<Gate>({
        status: 404,
        code: "NOT_FOUND",
        message: "This gate no longer exists.",
      });
    }
    if (version !== currentGate.version) {
      return designPreviewError<Gate>(STALE_VERSION_ERROR);
    }
    if (gateRequest.name && isPreviewGateNameTaken(gateRequest.name, gateId)) {
      return designPreviewError<Gate>(PREVIEW_GATE_NAME_TAKEN_ERROR);
    }
    const mergedGate = { ...currentGate, ...gateRequest };
    const updatedGate: Gate = {
      ...mergedGate,
      openHours: previewOpenHours(mergedGate),
      version: version + 1,
    };
    previewGates = previewGates.map((gate) =>
      gate.id === gateId ? updatedGate : gate,
    );
    return designPreviewResponse(updatedGate);
  }
  return handleRequest<Gate>(() =>
    clientRequest(versionHeaders(version)).patch(
      `estate/gates/${encodeURIComponent(gateId)}`,
      gateRequest,
    ),
  );
}

function getVisitorRulesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewVisitorRules);
  }
  return handleRequest<VisitorRules>(() =>
    clientRequest().get("estate/visitor-rules"),
  );
}

function updateVisitorRulesApi({
  version,
  ...visitorRulesRequest
}: VisitorRulesUpdate) {
  if (IS_DESIGN_PREVIEW) {
    if (version !== previewVisitorRules.version) {
      return designPreviewError<VisitorRules>(STALE_VERSION_ERROR);
    }
    previewVisitorRules = {
      ...previewVisitorRules,
      ...visitorRulesRequest,
      gatePhotoRetentionDays: previewVisitorRules.gatePhotoRetentionDays,
      version: version + 1,
    };
    return designPreviewResponse(previewVisitorRules);
  }
  return handleRequest<VisitorRules>(() =>
    clientRequest(versionHeaders(version)).put(
      "estate/visitor-rules",
      visitorRulesRequest,
    ),
  );
}

export {
  createSetupCallRequestApi,
  createTrainingRequestApi,
  getEstateProfileApi,
  updateEstateProfileApi,
  putRulesDocumentApi,
  deleteRulesDocumentApi,
  getSettlementAccountApi,
  getBanksApi,
  resolveSettlementAccountApi,
  updateSettlementAccountApi,
  getGatesApi,
  createGateApi,
  updateGateApi,
  getVisitorRulesApi,
  updateVisitorRulesApi,
};
