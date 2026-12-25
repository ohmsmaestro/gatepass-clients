/**
 * Design preview of the incidents pages: the six rows drawn on
 * 168 · Incidents, the emergency alert of 169 · Gate 1 — incident detail
 * and what 170 · close incident and 171 · incident closed do to them. The
 * records are held in memory, so a note, a new owner, a close and its
 * "Undo" show on the next screen. The emergency alert is the one the
 * overview's banner shows (`gate-preview`).
 */
import { addDaysToDayKey, todayDayKey } from "@gatepass/core";
import type { ApiError } from "./client/request";
import {
  previewMarkIncidentSeen,
  readPreviewEmergency,
  setPreviewEmergency,
} from "./gate-preview";
import type {
  Incident,
  IncidentActiveEmergency,
  IncidentCategory,
  IncidentClose,
  IncidentCloseResponse,
  IncidentCreateRequest,
  IncidentDetail,
  IncidentListQuery,
  IncidentListResponse,
  IncidentRow,
  IncidentStatus,
  IncidentTimelineEvent,
  IncidentType,
} from "./interfaces/incidents";
import type { PreviewResult } from "./people-preview";

/** Rows of 168 · Incidents ("Showing 1–6 of 44 incidents"). */
const PREVIEW_ROWS_PER_PAGE = 6;
/** The artboard's "Closed 41": three rows are drawn, the rest are sample data. */
const ARTBOARD_CLOSED_COUNT = 41;
/** The artboard's "Emergency alerts 3": one is open, two are sample data. */
const CLOSED_EMERGENCY_NUMBERS = [402, 391];
const UNDO_WINDOW_MILLISECONDS = 10 * 1000;

const LAGOS_OFFSET = "+01:00";
const GATE_1_ID = "00000000-0000-4000-8000-00000000a001";
const GATE_2_ID = "00000000-0000-4000-8000-00000000a002";
const MUSA_GUARD_ID = "00000000-0000-4000-8000-000000006001";
const MUSA_PHONE = "+2348029904417";

/** The signed-in sample user and the team of 201 · Team & roles. */
const FUNMI = {
  userId: "00000000-0000-4000-8000-0000000007b1",
  name: "Funmi Adeyemi",
};
const PREVIEW_OWNERS: Record<string, string> = {
  [FUNMI.userId]: FUNMI.name,
  "00000000-0000-4000-8000-0000000007b2": "Bayo Ojo",
  "00000000-0000-4000-8000-0000000007b4": "Rotimi Alabi",
};
const BAYO_USER_ID = "00000000-0000-4000-8000-0000000007b2";

/** The emergency alert of the overview's banner is INC-0413 here. */
const EMERGENCY_INCIDENT_ID =
  readPreviewEmergency()?.incidentId ?? "00000000-0000-4000-8000-00001c000412";
const EMERGENCY_REFERENCE_NUMBER = 413;
const REFUSED_ID_REFERENCE_NUMBER = 412;

function incidentId(referenceNumber: number): string {
  return referenceNumber === EMERGENCY_REFERENCE_NUMBER
    ? EMERGENCY_INCIDENT_ID
    : `00000000-0000-4000-8000-00001d${String(referenceNumber).padStart(6, "0")}`;
}

function referenceOf(referenceNumber: number): string {
  return `INC-${String(referenceNumber).padStart(4, "0")}`;
}

function eventId(referenceNumber: number, eventNumber: number): string {
  return `00000000-0000-4000-8000-0e${String(referenceNumber).padStart(4, "0")}${String(eventNumber).padStart(6, "0")}`;
}

function dayAt(daysAgo: number, clockTime: string): string {
  return `${addDaysToDayKey(todayDayKey(), -daysAgo)}T${clockTime}:00${LAGOS_OFFSET}`;
}

function notFound<ResponseData>(): PreviewResult<ResponseData> {
  return {
    error: {
      status: 404,
      code: "NOT_FOUND",
      message: "This incident no longer exists.",
    },
  };
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

/** An incident with what its row draws beyond the record itself. */
interface PreviewIncident {
  detail: IncidentDetail;
  tag: string;
  title: string;
  context: string;
  /** Who is told when it closes (`told[]`). */
  toldNames: string[];
}

interface PreviewIncidentFields {
  referenceNumber: number;
  tag: string;
  title: string;
  context: string;
  raisedAt: string;
  category: IncidentCategory;
  type: IncidentType;
  typeLabel: string;
  status: IncidentStatus;
  ownerName: string | null;
  ownerUserId?: string | null;
  where: string;
  gateId?: string | null;
  raisedByName: string;
  raisedByGuard?: boolean;
  involved?: string | null;
  description?: string | null;
}

function previewIncident(
  incidentFields: PreviewIncidentFields,
): PreviewIncident {
  const isClosed = incidentFields.status === "CLOSED";
  const isGuard = incidentFields.raisedByGuard ?? true;
  const raisedEvent: IncidentTimelineEvent = {
    id: eventId(incidentFields.referenceNumber, 1),
    type: "RAISED",
    actor: {
      type: isGuard ? "GUARD" : "CONSOLE_USER",
      id: null,
      name: incidentFields.raisedByName,
    },
    text: incidentFields.title,
    at: incidentFields.raisedAt,
  };
  return {
    tag: incidentFields.tag,
    title: incidentFields.title,
    context: incidentFields.context,
    toldNames: [incidentFields.raisedByName.split(" ")[0] ?? ""],
    detail: {
      id: incidentId(incidentFields.referenceNumber),
      reference: referenceOf(incidentFields.referenceNumber),
      category: incidentFields.category,
      type: incidentFields.type,
      status: incidentFields.status,
      urgent: incidentFields.category === "EMERGENCY",
      gateId: incidentFields.gateId ?? null,
      raisedByType: isGuard ? "GUARD" : "CONSOLE_USER",
      raisedVia: isGuard ? "APP" : "CONSOLE",
      involved: incidentFields.involved ?? null,
      description: incidentFields.description ?? null,
      visitId: null,
      linkedIncidentId: null,
      owner: incidentFields.ownerName
        ? {
            userId: incidentFields.ownerUserId ?? null,
            name: incidentFields.ownerName,
          }
        : null,
      outcome: isClosed ? "HANDLED_ON_SITE" : null,
      reportNumber: null,
      closingNote: isClosed ? "Handled on site." : null,
      openedAt: incidentFields.raisedAt,
      closedAt: isClosed ? incidentFields.raisedAt : null,
      closedBy: isClosed
        ? { userId: null, name: incidentFields.ownerName ?? FUNMI.name }
        : null,
      version: 1,
      timeline: [raisedEvent],
      recipients: { seen: 0, total: 0, youSeen: true },
      photoUrl: null,
      linkedVisit: null,
      linkedIncident: null,
      where: incidentFields.where,
      typeLabel: incidentFields.typeLabel,
      raisedBy: {
        name: incidentFields.raisedByName,
        ...(isGuard ? { phone: MUSA_PHONE } : {}),
      },
    },
  };
}

/** The alert of 169: who was alerted, who saw it, and Mr Bayo's note. */
function emergencyIncident(): PreviewIncident {
  const emergency = previewIncident({
    referenceNumber: EMERGENCY_REFERENCE_NUMBER,
    tag: "SOS",
    title: "Emergency alert · security threat",
    context: "Gate 1 · raised by Musa A.",
    raisedAt: dayAt(0, "14:48"),
    category: "EMERGENCY",
    type: "SOS_SECURITY_THREAT",
    typeLabel: "Security threat",
    status: "OPEN",
    ownerName: "Mr Bayo",
    ownerUserId: BAYO_USER_ID,
    where: "Gate 1 · Main entrance",
    gateId: GATE_1_ID,
    raisedByName: "Musa Abubakar",
    involved: "Dispatch rider (unknown)",
  });
  const timelineEvent = (
    eventNumber: number,
    type: IncidentTimelineEvent["type"],
    actorName: string,
    clockTime: string,
    text: string,
    actorType: IncidentTimelineEvent["actor"]["type"] = "CONSOLE_USER",
  ): IncidentTimelineEvent => ({
    id: eventId(EMERGENCY_REFERENCE_NUMBER, eventNumber),
    type,
    actor: { type: actorType, id: null, name: actorName },
    text,
    at: dayAt(0, clockTime),
  });
  return {
    ...emergency,
    toldNames: ["Musa", "Mr Bayo", "Ibrahim"],
    detail: {
      ...emergency.detail,
      linkedIncidentId: incidentId(REFUSED_ID_REFERENCE_NUMBER),
      timeline: [
        {
          ...timelineEvent(
            1,
            "RAISED",
            "Musa",
            "14:48",
            "Musa held the alert button for 3 seconds · security threat",
            "GUARD",
          ),
          actor: { type: "GUARD", id: MUSA_GUARD_ID, name: "Musa" },
        },
        timelineEvent(
          2,
          "ALERTED",
          "Gatepass",
          "14:48",
          "Security lead, 3 guards on shift, estate manager, accounts · by app and SMS",
          "SYSTEM",
        ),
        timelineEvent(
          3,
          "SEEN",
          "Mr Bayo",
          "14:48",
          "Security lead · on the way",
        ),
        timelineEvent(4, "SEEN", "Ibrahim", "14:49", "Gate 2", "GUARD"),
        timelineEvent(
          5,
          "ARRIVED",
          "Mr Bayo",
          "14:52",
          "Marked from his phone",
        ),
        timelineEvent(
          6,
          "NOTE",
          "Mr Bayo",
          "15:05",
          "Rider came back with two others and argued. Police not needed. They left at 3:05 pm.",
        ),
      ],
      recipients: { seen: 2, total: 6, youSeen: false },
      // No image in the preview: the page draws the artboard's stand-in.
      photoUrl: "",
      linkedVisit: {
        visitId: "00000000-0000-4000-8000-0000f2000002",
        label: "Dispatch rider",
        context: "No pass · refused ID · House 7 · 2:31 pm",
      },
      linkedIncident: {
        id: incidentId(REFUSED_ID_REFERENCE_NUMBER),
        reference: referenceOf(REFUSED_ID_REFERENCE_NUMBER),
        status: "OPEN",
      },
    },
  };
}

const CLOSED_SAMPLE_TITLES: {
  tag: string;
  title: string;
  context: string;
  category: IncidentCategory;
  type: IncidentType;
  typeLabel: string;
}[] = [
  {
    tag: "CR",
    title: "Car blocked the exit lane",
    context: "Gate 1 · moved after 10 minutes",
    category: "GATE",
    type: "OTHER",
    typeLabel: "Other",
  },
  {
    tag: "OV",
    title: "Overstay · electrician",
    context: "House 9 · 40 m over a 2 h visit",
    category: "VISIT",
    type: "OVERSTAY",
    typeLabel: "Overstay",
  },
  {
    tag: "PW",
    title: "Borehole pump tripped",
    context: "Raised by Grace O.",
    category: "ESTATE",
    type: "ESTATE_ISSUE",
    typeLabel: "Estate issue",
  },
  {
    tag: "ID",
    title: "Refused to give ID",
    context: "Gate 2 · walk-in · House 21",
    category: "GATE",
    type: "REFUSED_ID",
    typeLabel: "Refused ID",
  },
];

function closedSampleIncidents(): PreviewIncident[] {
  const sampleCount = ARTBOARD_CLOSED_COUNT - 3;
  return Array.from({ length: sampleCount }, (_, sampleNumber) => {
    const referenceNumber = 407 - sampleNumber;
    const isEmergency = CLOSED_EMERGENCY_NUMBERS.includes(referenceNumber);
    const sample = CLOSED_SAMPLE_TITLES[
      sampleNumber % CLOSED_SAMPLE_TITLES.length
    ] as (typeof CLOSED_SAMPLE_TITLES)[number];
    return previewIncident({
      referenceNumber,
      ...(isEmergency
        ? {
            tag: "SOS",
            title: "Emergency alert · false alarm",
            context: "Gate 2 · raised by Ibrahim S.",
            category: "EMERGENCY" as const,
            type: "SOS_OTHER" as const,
            typeLabel: "Other emergency",
          }
        : sample),
      raisedAt: dayAt(4 + sampleNumber, "10:20"),
      status: "CLOSED",
      ownerName: sampleNumber % 2 === 0 ? "Bayo O." : "Funmi A.",
      where: isEmergency ? "Gate 2" : "Palm Estate",
      gateId: isEmergency ? GATE_2_ID : null,
      raisedByName: isEmergency ? "Ibrahim Sani" : "Grace Okafor",
    });
  });
}

function artboardIncidents(): PreviewIncident[] {
  const refusedId = previewIncident({
    referenceNumber: REFUSED_ID_REFERENCE_NUMBER,
    tag: "ID",
    title: "Refused to give ID",
    context: "Gate 1 · delivery rider · House 7",
    raisedAt: dayAt(0, "14:31"),
    category: "GATE",
    type: "REFUSED_ID",
    typeLabel: "Refused ID",
    status: "OPEN",
    ownerName: null,
    where: "Gate 1 · Main entrance",
    gateId: GATE_1_ID,
    raisedByName: "Musa Abubakar",
    involved: "Dispatch rider (unknown)",
    description:
      "Delivery rider for House 7 refused to show ID and argued with the guard.",
  });
  return [
    emergencyIncident(),
    {
      ...refusedId,
      detail: {
        ...refusedId.detail,
        linkedIncidentId: EMERGENCY_INCIDENT_ID,
        linkedIncident: {
          id: EMERGENCY_INCIDENT_ID,
          reference: referenceOf(EMERGENCY_REFERENCE_NUMBER),
          status: "OPEN",
        },
      },
    },
    previewIncident({
      referenceNumber: 411,
      tag: "OV",
      title: "Overstay · plumber",
      context: "House 7 · 2 h 35 m on a 2 h visit",
      raisedAt: dayAt(0, "14:17"),
      category: "VISIT",
      type: "OVERSTAY",
      typeLabel: "Overstay",
      status: "WATCHING",
      ownerName: "Musa A.",
      where: "House 7",
      raisedByName: "Musa Abubakar",
      involved: "Chinedu Eze",
    }),
    previewIncident({
      referenceNumber: 410,
      tag: "CR",
      title: "Unknown car at Gate 2",
      context: "Denied entry · LSR 119 AA",
      raisedAt: dayAt(1, "21:40"),
      category: "GATE",
      type: "SUSPICIOUS",
      typeLabel: "Suspicious",
      status: "CLOSED",
      ownerName: "Bayo O.",
      ownerUserId: BAYO_USER_ID,
      where: "Gate 2",
      gateId: GATE_2_ID,
      raisedByName: "Ibrahim Sani",
      involved: "Vehicle LSR 119 AA",
    }),
    previewIncident({
      referenceNumber: 409,
      tag: "NO",
      title: "Noise complaint · House 3",
      context: "Raised by guard on patrol",
      raisedAt: dayAt(2, "22:15"),
      category: "ESTATE",
      type: "ESTATE_ISSUE",
      typeLabel: "Estate issue",
      status: "CLOSED",
      ownerName: "Funmi A.",
      ownerUserId: FUNMI.userId,
      where: "House 3",
      raisedByName: "Peter Danjuma",
    }),
    previewIncident({
      referenceNumber: 408,
      tag: "PW",
      title: "Streetlight out · Palm Ave",
      context: "Raised by Grace O.",
      raisedAt: dayAt(3, "19:05"),
      category: "ESTATE",
      type: "ESTATE_ISSUE",
      typeLabel: "Estate issue",
      status: "CLOSED",
      ownerName: "Funmi A.",
      ownerUserId: FUNMI.userId,
      where: "Palm Avenue",
      raisedByName: "Grace Okafor",
      raisedByGuard: false,
    }),
  ];
}

/** Newest first, as the list draws them. */
let previewIncidents: PreviewIncident[] = [
  ...artboardIncidents(),
  ...closedSampleIncidents(),
];
let nextReferenceNumber = 414;
let nextEventNumber = 100;

function findIncident(soughtIncidentId: string): PreviewIncident | undefined {
  return previewIncidents.find(
    (candidate) => candidate.detail.id === soughtIncidentId,
  );
}

function replaceIncident(changedIncident: PreviewIncident) {
  previewIncidents = previewIncidents.map((candidate) =>
    candidate.detail.id === changedIncident.detail.id
      ? changedIncident
      : candidate,
  );
}

function changeDetail(
  previewRecord: PreviewIncident,
  changedFields: Partial<IncidentDetail>,
): PreviewIncident {
  const changedIncident = {
    ...previewRecord,
    detail: {
      ...previewRecord.detail,
      ...changedFields,
      version: previewRecord.detail.version + 1,
    },
  };
  replaceIncident(changedIncident);
  return changedIncident;
}

function funmiEvent(
  type: IncidentTimelineEvent["type"],
  text: string | null,
): IncidentTimelineEvent {
  nextEventNumber += 1;
  return {
    id: eventId(0, nextEventNumber),
    type,
    actor: { type: "CONSOLE_USER", id: FUNMI.userId, name: "Funmi" },
    text,
    at: new Date().toISOString(),
  };
}

/** The record without what only the detail endpoint adds. */
function incidentOf(incidentDetail: IncidentDetail): Incident {
  return {
    id: incidentDetail.id,
    reference: incidentDetail.reference,
    category: incidentDetail.category,
    type: incidentDetail.type,
    status: incidentDetail.status,
    urgent: incidentDetail.urgent,
    gateId: incidentDetail.gateId,
    raisedByType: incidentDetail.raisedByType,
    raisedVia: incidentDetail.raisedVia,
    involved: incidentDetail.involved,
    description: incidentDetail.description,
    visitId: incidentDetail.visitId,
    linkedIncidentId: incidentDetail.linkedIncidentId,
    owner: incidentDetail.owner,
    outcome: incidentDetail.outcome,
    reportNumber: incidentDetail.reportNumber,
    closingNote: incidentDetail.closingNote,
    openedAt: incidentDetail.openedAt,
    closedAt: incidentDetail.closedAt,
    closedBy: incidentDetail.closedBy,
    version: incidentDetail.version,
  };
}

/* ------------------------------------------------------------------ */
/* List (168, 171)                                                     */
/* ------------------------------------------------------------------ */

function rowOf(previewRecord: PreviewIncident): IncidentRow {
  const { detail } = previewRecord;
  return {
    id: detail.id,
    reference: detail.reference,
    tag: previewRecord.tag,
    title: previewRecord.title,
    context: previewRecord.context,
    raisedAt: detail.openedAt,
    category: detail.category,
    owner: detail.owner ?? { userId: null, name: "" },
    status: detail.status,
  };
}

function isStillOpen(status: IncidentStatus): boolean {
  return status === "OPEN" || status === "WATCHING";
}

function activeEmergencyOf(): IncidentActiveEmergency | undefined {
  const emergency = findIncident(EMERGENCY_INCIDENT_ID);
  if (!emergency || !isStillOpen(emergency.detail.status)) {
    return undefined;
  }
  return {
    incidentId: emergency.detail.id,
    gateName: "Gate 1",
    raisedByFirstName: "Musa",
    raisedAt: emergency.detail.openedAt,
    seenBy: [
      "Mr Bayo",
      "Ibrahim",
      ...(emergency.detail.recipients.youSeen ? ["Funmi"] : []),
    ],
  };
}

/**
 * The list by tab, type and search. The date chip is not applied: the
 * sample incidents are dated from today backwards, so a range would cut
 * the artboard's totals.
 */
export function previewIncidentList(
  incidentListQuery: IncidentListQuery,
): IncidentListResponse {
  const searchText = incidentListQuery.search.trim().toLowerCase();
  const openIncidents = previewIncidents.filter((candidate) =>
    isStillOpen(candidate.detail.status),
  );
  const emergencies = previewIncidents.filter(
    (candidate) => candidate.detail.category === "EMERGENCY",
  );
  let tabIncidents = previewIncidents.filter(
    (candidate) => !isStillOpen(candidate.detail.status),
  );
  if (incidentListQuery.tab === "OPEN") {
    tabIncidents = openIncidents;
  } else if (incidentListQuery.tab === "EMERGENCY") {
    tabIncidents = emergencies;
  }
  const matchingIncidents = tabIncidents.filter(
    (candidate) =>
      (incidentListQuery.category === "" ||
        candidate.detail.category === incidentListQuery.category) &&
      (searchText === "" ||
        [candidate.detail.reference, candidate.title, candidate.context].some(
          (text) => text.toLowerCase().includes(searchText),
        )),
  );
  const firstRow = (incidentListQuery.page - 1) * PREVIEW_ROWS_PER_PAGE;
  const activeEmergency = activeEmergencyOf();
  return {
    page: incidentListQuery.page,
    size: PREVIEW_ROWS_PER_PAGE,
    total: matchingIncidents.length,
    items: matchingIncidents
      .slice(firstRow, firstRow + PREVIEW_ROWS_PER_PAGE)
      .map(rowOf),
    tabCounts: {
      open: openIncidents.length,
      closed: previewIncidents.length - openIncidents.length,
      emergency: emergencies.length,
    },
    ...(activeEmergency ? { activeEmergency } : {}),
  };
}

/** The sidebar badge: incidents that are open, not the watched ones. */
export function previewOpenIncidentCount(): number {
  return previewIncidents.filter(
    (candidate) => candidate.detail.status === "OPEN",
  ).length;
}

/* ------------------------------------------------------------------ */
/* Detail (169) and its changes                                        */
/* ------------------------------------------------------------------ */

export function previewIncidentDetail(
  soughtIncidentId: string,
): PreviewResult<IncidentDetail> {
  const previewRecord = findIncident(soughtIncidentId);
  if (!previewRecord) {
    return notFound();
  }
  const linkedIncident = previewRecord.detail.linkedIncident
    ? findIncident(previewRecord.detail.linkedIncident.id)
    : undefined;
  return {
    data: {
      ...previewRecord.detail,
      linkedIncident: linkedIncident
        ? {
            id: linkedIncident.detail.id,
            reference: linkedIncident.detail.reference,
            status: linkedIncident.detail.status,
          }
        : null,
    },
  };
}

/** The signed-in user has seen the alert: "3 of 6 · including you". */
export function previewMarkSeen(soughtIncidentId: string): void {
  previewMarkIncidentSeen(soughtIncidentId);
  const previewRecord = findIncident(soughtIncidentId);
  if (!previewRecord || previewRecord.detail.recipients.youSeen) {
    return;
  }
  replaceIncident({
    ...previewRecord,
    detail: {
      ...previewRecord.detail,
      recipients: {
        ...previewRecord.detail.recipients,
        seen: previewRecord.detail.recipients.seen + 1,
        youSeen: true,
      },
      timeline: [
        ...previewRecord.detail.timeline,
        funmiEvent("SEEN", "Estate manager · on the console"),
      ],
    },
  });
}

export function previewAddIncidentNote(
  soughtIncidentId: string,
  noteText: string,
): PreviewResult<IncidentTimelineEvent> {
  const previewRecord = findIncident(soughtIncidentId);
  if (!previewRecord) {
    return notFound();
  }
  const noteEvent = funmiEvent("NOTE", noteText);
  changeDetail(previewRecord, {
    timeline: [...previewRecord.detail.timeline, noteEvent],
  });
  return { data: noteEvent };
}

export function previewUpdateIncidentOwner(
  soughtIncidentId: string,
  ownerUserId: string | null,
): PreviewResult<Incident> {
  const previewRecord = findIncident(soughtIncidentId);
  if (!previewRecord) {
    return notFound();
  }
  const ownerName =
    ownerUserId === null
      ? null
      : (PREVIEW_OWNERS[ownerUserId] ?? "Estate team member");
  const changedIncident = changeDetail(previewRecord, {
    owner:
      ownerUserId === null || ownerName === null
        ? null
        : { userId: ownerUserId, name: ownerName },
    timeline: [
      ...previewRecord.detail.timeline,
      funmiEvent(
        "REASSIGNED",
        ownerName === null ? "Owner removed" : `Now owned by ${ownerName}`,
      ),
    ],
  });
  return { data: incidentOf(changedIncident.detail) };
}

export function previewCreateIncident(
  createRequest: IncidentCreateRequest,
): PreviewResult<Incident> {
  const referenceNumber = nextReferenceNumber;
  nextReferenceNumber += 1;
  const [title = "Incident", ...detailLines] =
    createRequest.description.split("\n");
  const gateName =
    createRequest.gateId === GATE_2_ID
      ? "Gate 2"
      : createRequest.gateId
        ? "Gate 1"
        : null;
  const ownerName = createRequest.ownerUserId
    ? (PREVIEW_OWNERS[createRequest.ownerUserId] ?? null)
    : null;
  const createdIncident = previewIncident({
    referenceNumber,
    tag: title.slice(0, 2).toUpperCase(),
    title,
    context: [gateName, "Logged by Funmi A."].filter(Boolean).join(" · "),
    raisedAt: new Date().toISOString(),
    category: createRequest.category,
    type: createRequest.type,
    typeLabel: title,
    status: "OPEN",
    ownerName,
    ownerUserId: createRequest.ownerUserId ?? null,
    where: gateName ?? "",
    gateId: createRequest.gateId ?? null,
    raisedByName: FUNMI.name,
    raisedByGuard: false,
    description: detailLines.join("\n").trim() || null,
  });
  previewIncidents = [createdIncident, ...previewIncidents];
  return { data: incidentOf(createdIncident.detail) };
}

/* ------------------------------------------------------------------ */
/* Close and undo (170, 171)                                           */
/* ------------------------------------------------------------------ */

/** What "Undo" puts back, for 10 seconds after a close. */
interface PreviewUndo {
  incidentId: string;
  undoUntil: number;
  previousRecords: PreviewIncident[];
  previousEmergency: ReturnType<typeof readPreviewEmergency>;
}

let previewUndo: PreviewUndo | null = null;

const ALREADY_CLOSED_ERROR: ApiError = {
  status: 409,
  code: "INCIDENT_ALREADY_CLOSED",
  message: "This incident was already closed.",
};

const UNDO_WINDOW_PASSED_ERROR: ApiError = {
  status: 409,
  code: "UNDO_WINDOW_PASSED",
  message: "The time to undo this has passed.",
};

function closeRecord(
  previewRecord: PreviewIncident,
  closeRequest: IncidentClose,
): PreviewIncident {
  return changeDetail(previewRecord, {
    status: "CLOSED",
    outcome: closeRequest.outcome,
    reportNumber: closeRequest.reportNumber ?? null,
    closingNote: closeRequest.closingNote,
    closedAt: new Date().toISOString(),
    closedBy: FUNMI,
    timeline: [
      ...previewRecord.detail.timeline,
      funmiEvent("CLOSED", closeRequest.closingNote),
    ],
  });
}

export function previewCloseIncident(
  closeRequest: IncidentClose,
): PreviewResult<IncidentCloseResponse> {
  const previewRecord = findIncident(closeRequest.incidentId);
  if (!previewRecord) {
    return notFound();
  }
  if (!isStillOpen(previewRecord.detail.status)) {
    return { error: ALREADY_CLOSED_ERROR };
  }
  if (closeRequest.outcome === "STILL_A_RISK") {
    const watchedIncident = changeDetail(previewRecord, {
      status: "WATCHING",
      outcome: "STILL_A_RISK",
      timeline: [
        ...previewRecord.detail.timeline,
        funmiEvent("NOTE", closeRequest.closingNote),
      ],
    });
    return {
      data: { incident: incidentOf(watchedIncident.detail), told: [] },
    };
  }

  const linkedRecord =
    closeRequest.closeLinked && previewRecord.detail.linkedIncident
      ? findIncident(previewRecord.detail.linkedIncident.id)
      : undefined;
  const closedLinkedRecord =
    linkedRecord && isStillOpen(linkedRecord.detail.status)
      ? linkedRecord
      : undefined;
  const undoUntil = Date.now() + UNDO_WINDOW_MILLISECONDS;
  previewUndo = {
    incidentId: previewRecord.detail.id,
    undoUntil,
    previousRecords: closedLinkedRecord
      ? [previewRecord, closedLinkedRecord]
      : [previewRecord],
    previousEmergency: readPreviewEmergency(),
  };

  const closedIncident = closeRecord(previewRecord, closeRequest);
  if (closedLinkedRecord) {
    closeRecord(closedLinkedRecord, closeRequest);
  }
  const closedIds = previewUndo.previousRecords.map(
    (closedRecord) => closedRecord.detail.id,
  );
  if (closedIds.includes(EMERGENCY_INCIDENT_ID)) {
    setPreviewEmergency(null);
  }
  return {
    data: {
      incident: incidentOf(closedIncident.detail),
      told: previewRecord.toldNames.filter(Boolean),
      undoUntil: new Date(undoUntil).toISOString(),
    },
  };
}

/** "Undo": the incident, and any closed with it, are as they were. */
export function previewReopenIncident(
  soughtIncidentId: string,
): PreviewResult<Incident> {
  const previewRecord = findIncident(soughtIncidentId);
  if (!previewRecord) {
    return notFound();
  }
  if (
    previewUndo === null ||
    previewUndo.incidentId !== soughtIncidentId ||
    Date.now() > previewUndo.undoUntil
  ) {
    return { error: UNDO_WINDOW_PASSED_ERROR };
  }
  for (const previousRecord of previewUndo.previousRecords) {
    replaceIncident({
      ...previousRecord,
      detail: {
        ...previousRecord.detail,
        version: previousRecord.detail.version + 2,
        timeline: [
          ...previousRecord.detail.timeline,
          funmiEvent("REOPENED", null),
        ],
      },
    });
  }
  setPreviewEmergency(previewUndo.previousEmergency);
  previewUndo = null;
  const reopenedIncident = findIncident(soughtIncidentId) ?? previewRecord;
  return { data: incidentOf(reopenedIncident.detail) };
}

/** Open incidents for the "Linked incident" picker of 167 · ban a visitor. */
export function previewIncidentReference(
  soughtIncidentId: string,
): string | null {
  return findIncident(soughtIncidentId)?.detail.reference ?? null;
}
