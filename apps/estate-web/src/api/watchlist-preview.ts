/**
 * Design preview of 166 · Watchlist: the four active entries the artboard
 * draws and a few expired ones, held in memory so an entry added on
 * 167 · ban a visitor, or removed from its row, shows on the list. The
 * linked incidents are the ones of the incidents preview.
 */
import { addDaysToDayKey, todayDayKey } from "@gatepass/core";
import type { ApiError } from "./client/request";
import { previewIncidentReference } from "./incidents-preview";
import type {
  WatchlistCreateRequest,
  WatchlistEntry,
  WatchlistLasts,
  WatchlistListResponse,
  WatchlistQuery,
} from "./interfaces/watchlist";
import type { PreviewResult } from "./people-preview";

/** The artboard's "Expired 11", of which a few sample rows are held. */
const ARTBOARD_EXPIRED_COUNT = 11;
const PREVIEW_PAGE_SIZE = 25;
const LAGOS_OFFSET = "+01:00";
const LASTS_DAYS: Record<WatchlistLasts, number | null> = {
  DAYS_7: 7,
  DAYS_30: 30,
  DAYS_90: 90,
  PERMANENT: null,
};

const FUNMI = {
  userId: "00000000-0000-4000-8000-0000000007b1",
  name: "Funmi Adeyemi",
};
const BAYO = {
  userId: "00000000-0000-4000-8000-0000000007b2",
  name: "Bayo Ojo",
};
/** INC-0412 "Refused to give ID" of the incidents preview. */
const REFUSED_ID_INCIDENT_ID = "00000000-0000-4000-8000-00001d000412";

function entryId(entryNumber: number): string {
  return `00000000-0000-4000-8000-0000a7${String(entryNumber).padStart(6, "0")}`;
}

function endOfDay(daysFromToday: number): string {
  return `${addDaysToDayKey(todayDayKey(), daysFromToday)}T23:59:00${LAGOS_OFFSET}`;
}

function startOfDay(daysFromToday: number): string {
  return `${addDaysToDayKey(todayDayKey(), daysFromToday)}T09:00:00${LAGOS_OFFSET}`;
}

function watchlistEntry(
  entryNumber: number,
  entryFields: Pick<
    WatchlistEntry,
    "nameOrDescription" | "reason" | "action" | "lasts" | "addedBy"
  > &
    Partial<WatchlistEntry> & { endsInDays: number | null },
): WatchlistEntry {
  const { endsInDays, ...watchlistFields } = entryFields;
  return {
    id: entryId(entryNumber),
    phone: null,
    plate: null,
    incidentId: null,
    incidentReference: null,
    expiresAt: endsInDays === null ? null : endOfDay(endsInDays),
    status: endsInDays !== null && endsInDays < 0 ? "EXPIRED" : "ACTIVE",
    createdAt: startOfDay(-1),
    matches: 0,
    version: 1,
    ...watchlistFields,
  };
}

/** The four rows of the artboard; the end dates are counted from today. */
let previewEntries: WatchlistEntry[] = [
  watchlistEntry(1, {
    nameOrDescription: "Dispatch rider (unknown)",
    phone: "0813 ••• 2291",
    plate: "LND 482 KJ",
    reason: "Refused ID and returned with others",
    incidentId: REFUSED_ID_INCIDENT_ID,
    incidentReference: "INC-0412",
    action: "STOP",
    lasts: "DAYS_30",
    endsInDays: 30,
    addedBy: FUNMI,
  }),
  watchlistEntry(2, {
    nameOrDescription: "Segun Ola",
    reason: "Dismissed by household · keep out",
    action: "STOP",
    lasts: "PERMANENT",
    endsInDays: null,
    addedBy: BAYO,
  }),
  watchlistEntry(3, {
    nameOrDescription: "Vehicle LSR 119 AA",
    plate: "LSR 119 AA",
    reason: "Loitered at Gate 2 at night",
    incidentId: "00000000-0000-4000-8000-00001d000397",
    incidentReference: "INC-0397",
    action: "WARN",
    lasts: "DAYS_30",
    endsInDays: 11,
    addedBy: BAYO,
  }),
  watchlistEntry(4, {
    nameOrDescription: "Ifeanyi Joseph",
    reason: "Unpaid damage to House 3 gate",
    action: "WARN",
    lasts: "DAYS_7",
    endsInDays: 7,
    addedBy: FUNMI,
  }),
  // Not on the artboard: the Expired tab is not designed; sample data.
  watchlistEntry(5, {
    nameOrDescription: "Hawker with a red cart",
    reason: "Kept coming back after being turned away",
    action: "WARN",
    lasts: "DAYS_7",
    endsInDays: -3,
    addedBy: BAYO,
  }),
  watchlistEntry(6, {
    nameOrDescription: "Vehicle KJA 508 BT",
    plate: "KJA 508 BT",
    reason: "Followed a resident through Gate 1",
    action: "STOP",
    lasts: "DAYS_30",
    endsInDays: -9,
    addedBy: FUNMI,
  }),
  watchlistEntry(7, {
    nameOrDescription: "Sunday Eke",
    phone: "0802 ••• 7714",
    reason: "Former gardener · tools went missing",
    action: "STOP",
    lasts: "DAYS_90",
    endsInDays: -20,
    addedBy: BAYO,
  }),
];
let nextEntryNumber = 20;

function notFound<ResponseData>(): PreviewResult<ResponseData> {
  const error: ApiError = {
    status: 404,
    code: "NOT_FOUND",
    message: "This entry is no longer on the watchlist.",
  };
  return { error };
}

export function previewWatchlist(
  watchlistQuery: WatchlistQuery,
): WatchlistListResponse {
  const searchText = watchlistQuery.search.trim().toLowerCase();
  const activeEntries = previewEntries.filter(
    (candidate) => candidate.status === "ACTIVE",
  );
  const expiredEntries = previewEntries.filter(
    (candidate) => candidate.status === "EXPIRED",
  );
  const matchingEntries = (
    watchlistQuery.tab === "ACTIVE" ? activeEntries : expiredEntries
  ).filter(
    (candidate) =>
      searchText === "" ||
      [candidate.nameOrDescription, candidate.phone, candidate.plate].some(
        (text) => text?.toLowerCase().includes(searchText),
      ),
  );
  const firstRow = (watchlistQuery.page - 1) * PREVIEW_PAGE_SIZE;
  return {
    page: watchlistQuery.page,
    size: PREVIEW_PAGE_SIZE,
    total: matchingEntries.length,
    items: matchingEntries.slice(firstRow, firstRow + PREVIEW_PAGE_SIZE),
    tabCounts: {
      active: activeEntries.length,
      expired: Math.max(ARTBOARD_EXPIRED_COUNT, expiredEntries.length),
    },
  };
}

export function previewCreateWatchlistEntry(
  createRequest: WatchlistCreateRequest,
): PreviewResult<WatchlistEntry> {
  nextEntryNumber += 1;
  const createdEntry = watchlistEntry(nextEntryNumber, {
    nameOrDescription: createRequest.nameOrDescription,
    phone: createRequest.phone ?? null,
    plate: createRequest.plate ?? null,
    incidentId: createRequest.incidentId ?? null,
    incidentReference: createRequest.incidentId
      ? previewIncidentReference(createRequest.incidentId)
      : null,
    reason: createRequest.reason,
    action: createRequest.action,
    lasts: createRequest.lasts,
    endsInDays: LASTS_DAYS[createRequest.lasts],
    addedBy: FUNMI,
    createdAt: new Date().toISOString(),
  });
  previewEntries = [createdEntry, ...previewEntries];
  return { data: createdEntry };
}

export function previewRemoveWatchlistEntry(
  entryId: string,
): PreviewResult<null> {
  if (!previewEntries.some((candidate) => candidate.id === entryId)) {
    return notFound();
  }
  previewEntries = previewEntries.filter(
    (candidate) => candidate.id !== entryId,
  );
  return { data: null };
}
