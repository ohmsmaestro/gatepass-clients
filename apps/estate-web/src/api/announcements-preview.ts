/**
 * Design preview of 196 · Announcements and 197 · Announcements — sent:
 * the audience counts of the "Send to" chips and the three announcements
 * of the "Sent" card. An announcement sent, scheduled, cancelled or
 * unpinned here is kept in memory, so it shows in the list until reload.
 */
import type { ApiError } from "./client/request";
import type {
  Announcement,
  AnnouncementAudiences,
  AnnouncementCategory,
  AnnouncementCreateRequest,
  AnnouncementCreateResponse,
  AnnouncementListQuery,
  AnnouncementListResponse,
  AnnouncementUnpin,
  AudienceRole,
} from "./interfaces/announcements";
import type { PreviewResult } from "./people-preview";
import { previewUnitDetail } from "./people-preview";
import { previewStreetNamed } from "./reference";

const PREVIEW_PAGE_SIZE = 25;
const PREVIEW_LENGTH = 90;

/* The artboard's chips: "Residents · 212", "Landlords · 41", "Guards · 14". */
const ARTBOARD_RESIDENT_COUNT = 212;
const ARTBOARD_LANDLORD_COUNT = 41;
const ARTBOARD_GUARD_COUNT = 14;
/** "about ₦1,070 for 267 people": ₦4 a text message. */
const SMS_UNIT_COST_KOBO = 400;

/**
 * Residents by street. The artboard draws no street picker; the split is
 * sample data that adds up to the 212 residents.
 */
const STREET_RESIDENTS: [streetName: string, residents: number][] = [
  ["Palm Avenue", 61],
  ["Oak Close", 83],
  ["Cedar Road", 26],
  ["Coconut Close", 19],
  ["Hibiscus Way", 14],
  ["Mango Drive", 9],
];

function previewId(recordNumber: number): string {
  return `00000000-0000-4000-8000-0000a22${String(recordNumber).padStart(5, "0")}`;
}

const ROLE_LABELS: Record<AudienceRole, string> = {
  RESIDENTS: "Residents",
  LANDLORDS: "Landlords",
  GUARDS: "Guards",
};

function sentAnnouncement(
  recordNumber: number,
  announcementFields: Pick<
    Announcement,
    "title" | "body" | "audienceRoles" | "sentAt" | "readPct" | "category"
  >,
): Announcement {
  const audienceRoles = announcementFields.audienceRoles ?? [];
  return {
    id: previewId(recordNumber),
    preview: announcementFields.body ?? "",
    audiences: audienceRoles.map((audienceRole) => ROLE_LABELS[audienceRole]),
    streetId: null,
    unitId: null,
    scheduledFor: null,
    status: "SENT",
    pinUntil: null,
    alsoSms: false,
    version: 1,
    ...announcementFields,
  };
}

/** The "Sent" card of 196, newest first. */
let previewAnnouncements: Announcement[] = [
  sentAnnouncement(1, {
    title: "Water off on Palm Avenue, Sat 10 am – 2 pm",
    body: "Borehole pump repair. Store water on Friday.",
    audienceRoles: ["RESIDENTS"],
    sentAt: "2026-12-19T09:12:00+01:00",
    readPct: 77,
    category: "WATER",
  }),
  sentAnnouncement(2, {
    title: "Gate 2 closes at 10 pm over the holidays",
    body: "Use Gate 1 after 10 pm until 2 Jan.",
    audienceRoles: ["RESIDENTS", "GUARDS"],
    sentAt: "2026-12-15T16:40:00+01:00",
    readPct: 88,
    category: "SECURITY",
  }),
  sentAnnouncement(3, {
    title: "Q1 service charge is now billed",
    body: "₦75,000 per unit, due 1 Jan.",
    audienceRoles: ["LANDLORDS", "RESIDENTS"],
    sentAt: "2026-12-01T08:00:00+01:00",
    readPct: 95,
    category: "BILLING",
  }),
];
let nextRecordNumber = previewAnnouncements.length + 1;

function previewError(
  status: number,
  code: string,
  message: string,
): { error: ApiError } {
  return { error: { status, code, message } };
}

export function previewAnnouncementAudiences(): AnnouncementAudiences {
  return {
    residents: ARTBOARD_RESIDENT_COUNT,
    landlords: ARTBOARD_LANDLORD_COUNT,
    guards: ARTBOARD_GUARD_COUNT,
    streets: STREET_RESIDENTS.map(([streetName, residents]) => {
      const street = previewStreetNamed(streetName);
      return { id: street.id, name: street.name, residents };
    }),
    smsUnitCostKobo: SMS_UNIT_COST_KOBO,
  };
}

export function previewAnnouncementList(
  announcementListQuery: AnnouncementListQuery,
): AnnouncementListResponse {
  const { audience } = announcementListQuery;
  const matchingAnnouncements = previewAnnouncements.filter(
    (announcement) =>
      announcement.status !== "CANCELLED" &&
      (audience === "" ||
        (announcement.audienceRoles ?? []).includes(audience)),
  );
  const firstRow = (announcementListQuery.page - 1) * PREVIEW_PAGE_SIZE;
  return {
    page: announcementListQuery.page,
    size: PREVIEW_PAGE_SIZE,
    total: matchingAnnouncements.length,
    items: matchingAnnouncements.slice(firstRow, firstRow + PREVIEW_PAGE_SIZE),
  };
}

/** The server classifies by keyword when the composer names no category. */
function categoryOf(announcementText: string): AnnouncementCategory {
  const lowerCaseText = announcementText.toLowerCase();
  if (/water|borehole|tanker/.test(lowerCaseText)) {
    return "WATER";
  }
  if (/gate|guard|security|visitor/.test(lowerCaseText)) {
    return "SECURITY";
  }
  if (/levy|charge|bill|payment|₦/.test(lowerCaseText)) {
    return "BILLING";
  }
  return "GENERAL";
}

function previewOf(body: string): string {
  return body.length > PREVIEW_LENGTH
    ? `${body.slice(0, PREVIEW_LENGTH).trimEnd()}…`
    : body;
}

export function previewCreateAnnouncement(
  createRequest: AnnouncementCreateRequest,
): PreviewResult<AnnouncementCreateResponse> {
  const audiences = previewAnnouncementAudiences();
  const recipientCounts = { residents: 0, landlords: 0, guards: 0 };
  const audienceLabels: string[] = [];

  if (createRequest.unitId) {
    const unitResult = previewUnitDetail(createRequest.unitId);
    if ("error" in unitResult) {
      return unitResult;
    }
    recipientCounts.residents =
      unitResult.data.people.household.length +
      (unitResult.data.people.tenant ? 1 : 0);
    audienceLabels.push(unitResult.data.unit.label);
  } else if (createRequest.streetId) {
    const street = audiences.streets.find(
      (audienceStreet) => audienceStreet.id === createRequest.streetId,
    );
    recipientCounts.residents = street?.residents ?? 0;
    audienceLabels.push(street?.name ?? "One street");
  } else {
    for (const audienceRole of createRequest.audienceRoles) {
      audienceLabels.push(ROLE_LABELS[audienceRole]);
    }
    if (createRequest.audienceRoles.includes("RESIDENTS")) {
      recipientCounts.residents = audiences.residents;
    }
    if (createRequest.audienceRoles.includes("LANDLORDS")) {
      recipientCounts.landlords = audiences.landlords;
    }
    if (createRequest.audienceRoles.includes("GUARDS")) {
      recipientCounts.guards = audiences.guards;
    }
  }

  const recipientCount =
    recipientCounts.residents +
    recipientCounts.landlords +
    recipientCounts.guards;
  if (recipientCount === 0) {
    return previewError(
      422,
      "ANNOUNCEMENT_NO_AUDIENCE",
      "Choose who to send to.",
    );
  }

  const isScheduled = Boolean(createRequest.scheduledFor);
  const announcement: Announcement = {
    id: previewId(nextRecordNumber),
    title: createRequest.title,
    preview: previewOf(createRequest.body),
    body: createRequest.body,
    audiences: audienceLabels,
    audienceRoles: createRequest.audienceRoles,
    streetId: createRequest.streetId ?? null,
    unitId: createRequest.unitId ?? null,
    sentAt: isScheduled ? null : new Date().toISOString(),
    scheduledFor: createRequest.scheduledFor ?? null,
    status: isScheduled ? "SCHEDULED" : "SENT",
    pinUntil: createRequest.pinUntil ?? null,
    alsoSms: createRequest.alsoSms,
    readPct: 0,
    category:
      createRequest.category ??
      categoryOf(`${createRequest.title} ${createRequest.body}`),
    version: 1,
  };
  nextRecordNumber += 1;
  previewAnnouncements = [announcement, ...previewAnnouncements];

  return {
    data: {
      announcement,
      recipientCounts,
      smsCostKobo: createRequest.alsoSms
        ? recipientCount * SMS_UNIT_COST_KOBO
        : 0,
    },
  };
}

function findAnnouncement(announcementId: string): Announcement | undefined {
  return previewAnnouncements.find(
    (announcement) => announcement.id === announcementId,
  );
}

function replaceAnnouncement(changedAnnouncement: Announcement) {
  previewAnnouncements = previewAnnouncements.map((announcement) =>
    announcement.id === changedAnnouncement.id
      ? changedAnnouncement
      : announcement,
  );
}

const NOT_FOUND = previewError(
  404,
  "NOT_FOUND",
  "This announcement no longer exists.",
);

export function previewCancelAnnouncement(
  announcementId: string,
): PreviewResult<null> {
  const announcement = findAnnouncement(announcementId);
  if (!announcement) {
    return NOT_FOUND;
  }
  if (announcement.status !== "SCHEDULED") {
    return previewError(
      409,
      "ANNOUNCEMENT_ALREADY_SENT",
      "This announcement has already been sent.",
    );
  }
  replaceAnnouncement({
    ...announcement,
    status: "CANCELLED",
    version: announcement.version + 1,
  });
  return { data: null };
}

export function previewUnpinAnnouncement({
  announcementId,
  version,
}: AnnouncementUnpin): PreviewResult<Announcement> {
  const announcement = findAnnouncement(announcementId);
  if (!announcement) {
    return NOT_FOUND;
  }
  if (announcement.version !== version) {
    return previewError(
      409,
      "CONFLICT_STALE_VERSION",
      "Someone else changed this announcement.",
    );
  }
  const unpinnedAnnouncement: Announcement = {
    ...announcement,
    pinUntil: null,
    version: announcement.version + 1,
  };
  replaceAnnouncement(unpinnedAnnouncement);
  return { data: unpinnedAnnouncement };
}
