import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type {
  AuditLogPage,
  AuditLogQuery,
  AuditLogRow,
} from "@/api/interfaces/audit";

const MILLISECONDS_PER_MINUTE = 60 * 1000;
const MILLISECONDS_PER_DAY = 24 * 60 * MILLISECONDS_PER_MINUTE;

/** Rows a page of the log holds; the platform's default. */
export const AUDIT_LOG_PAGE_SIZE = 25;

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MILLISECONDS_PER_MINUTE).toISOString();
}

function daysAgo(days: number, minutes: number): string {
  return new Date(
    Date.now() -
      days * MILLISECONDS_PER_DAY -
      minutes * MILLISECONDS_PER_MINUTE,
  ).toISOString();
}

/* Design preview: the seven rows drawn on 206 · Settings — Activity log. */

/* The `userId`s of the preview team (`src/api/team.ts`). */
const PREVIEW_MANAGER_USER_ID = "00000000-0000-4000-8000-0000000007b1";
const PREVIEW_SECURITY_LEAD_USER_ID = "00000000-0000-4000-8000-0000000007b2";
const PREVIEW_ACCOUNTS_USER_ID = "00000000-0000-4000-8000-0000000007b3";

/** A row of the log and the `userId` of who did it, for the person filter. */
interface PreviewAuditEntry {
  actorId: string;
  row: AuditLogRow;
}

function previewEntry(actorId: string, row: AuditLogRow): PreviewAuditEntry {
  return { actorId, row };
}

const PREVIEW_AUDIT_ENTRIES: PreviewAuditEntry[] = [
  previewEntry(PREVIEW_MANAGER_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c001",
    at: minutesAgo(5),
    actor: { name: "Funmi Adeyemi", role: "Estate manager" },
    summary: "Added Dispatch rider to the watchlist",
    area: "WATCHLIST",
    clientLabel: "Chrome · Lekki",
  }),
  previewEntry(PREVIEW_SECURITY_LEAD_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c002",
    at: minutesAgo(8),
    actor: { name: "Bayo Ojo", role: "Security lead" },
    summary: "Marked on scene for INC-0413",
    area: "INCIDENTS",
    clientLabel: "Android app",
  }),
  previewEntry(PREVIEW_MANAGER_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c003",
    at: minutesAgo(40),
    actor: { name: "Funmi Adeyemi", role: "Estate manager" },
    summary: "Published the shift roster for 21 – 27 Dec",
    area: "SHIFT_ROSTER",
    clientLabel: "Chrome · Lekki",
  }),
  previewEntry(PREVIEW_ACCOUNTS_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c004",
    at: daysAgo(1, 30),
    actor: { name: "Ifeoma Kalu", role: "Accounts" },
    summary: "Exported the December statement",
    area: "LEVIES",
    clientLabel: "Chrome · Ikeja",
  }),
  previewEntry(PREVIEW_MANAGER_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c005",
    at: daysAgo(1, 200),
    actor: { name: "Funmi Adeyemi", role: "Estate manager" },
    summary: "Invited landlord Ola Odu for House 40",
    area: "LANDLORDS",
    clientLabel: "Chrome · Lekki",
  }),
  previewEntry(PREVIEW_SECURITY_LEAD_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c006",
    at: daysAgo(2, 60),
    actor: { name: "Bayo Ojo", role: "Security lead" },
    summary: "Reset the PIN for Adamu Eze",
    area: "GUARDS",
    clientLabel: "Chrome · Lekki",
  }),
  previewEntry(PREVIEW_MANAGER_USER_ID, {
    id: "00000000-0000-4000-8000-00000000c007",
    at: daysAgo(2, 300),
    actor: { name: "Funmi Adeyemi", role: "Estate manager" },
    summary: "Changed delivery time limit to 15 minutes",
    area: "VISITOR_RULES",
    clientLabel: "Chrome · Lekki",
  }),
];

/** The artboard's footer: "Showing 1–7 of 412 actions". */
const PREVIEW_UNFILTERED_TOTAL = 412;
const PREVIEW_ROWS_PER_PAGE = 7;

function previewAuditLog(auditLogQuery: AuditLogQuery): AuditLogPage {
  const searchText = auditLogQuery.search.trim().toLowerCase();
  const isFiltered =
    searchText !== "" ||
    auditLogQuery.actorId !== "" ||
    auditLogQuery.area !== "";
  const matchingRows = PREVIEW_AUDIT_ENTRIES.filter(
    ({ actorId, row }) =>
      (searchText === "" ||
        row.summary.toLowerCase().includes(searchText) ||
        row.actor.name.toLowerCase().includes(searchText)) &&
      (auditLogQuery.actorId === "" || actorId === auditLogQuery.actorId) &&
      (auditLogQuery.area === "" || row.area === auditLogQuery.area),
  ).map((previewAuditEntry) => previewAuditEntry.row);
  return {
    items: matchingRows,
    page: auditLogQuery.page,
    size: PREVIEW_ROWS_PER_PAGE,
    total: isFiltered ? matchingRows.length : PREVIEW_UNFILTERED_TOTAL,
    retention: "2 years",
  };
}

/* Endpoint function: estate managers only (`x-roles`). */

function getAuditLogApi(auditLogQuery: AuditLogQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewAuditLog(auditLogQuery));
  }
  return handleRequest<AuditLogPage>(() =>
    clientRequest().get("estate/audit-log", {
      params: {
        q: auditLogQuery.search.trim() || undefined,
        actorId: auditLogQuery.actorId || undefined,
        area: auditLogQuery.area || undefined,
        from: auditLogQuery.from || undefined,
        to: auditLogQuery.to || undefined,
        page: auditLogQuery.page,
        size: AUDIT_LOG_PAGE_SIZE,
      },
    }),
  );
}

export { getAuditLogApi };
