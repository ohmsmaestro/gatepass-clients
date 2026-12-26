/**
 * Design preview of the residents pages: the rows drawn on 189 · Residents
 * and the household of 190 · Adaeze Obi — resident detail. The homes come
 * from the units of `people-preview`, so a tenant is the same person on
 * the unit, landlord and resident pages; a pause made on 191 · suspend
 * access is kept in memory and shows on the unit page too.
 *
 * Nothing here holds a rent amount, and household phones are masked.
 */
import type { ApiError } from "./client/request";
import type {
  AccessSuspension,
  AccessSuspensionCreate,
  AccessSuspensionCreateResponse,
  ResidentDetail,
  ResidentListQuery,
  ResidentListResponse,
  ResidentRow,
  ResidentStatus,
} from "./interfaces/residents";
import type { HouseholdMember } from "./interfaces/units";
import {
  type PreviewResult,
  type PreviewTenancy,
  previewTenancies,
  setPreviewUnitSuspension,
} from "./people-preview";
import { previewStreetNamed } from "./reference";

/** Rows of 189 · Residents ("Showing 1–7 of 212 residents"). */
const PREVIEW_ROWS_PER_PAGE = 7;

/* The artboard's totals, of which seven rows are drawn. */
const ARTBOARD_RESIDENT_COUNT = 212;
/** "212 residents in 78 households" in the artboard's header. */
const ARTBOARD_RESIDENT_TOTAL = 212;
const ARTBOARD_HOUSEHOLD_COUNT = 78;
const ARTBOARD_STAFF_COUNT = 46;
const ARTBOARD_ENDED_COUNT = 12;

const MANAGER_NAME = "Funmi Adeyemi";
const HOUSE_12_LABEL = "House 12";

function previewId(recordNumber: number): string {
  return `00000000-0000-4000-8000-00007e5${String(recordNumber).padStart(5, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

/** What 189 and 190 draw for a tenant beyond the unit's own record. */
interface PreviewTenantExtras {
  phone: string;
  email: string | null;
  visitsThisMonth: number;
  passesThisMonth: ResidentDetail["passesThisMonth"];
}

const NO_PASSES: ResidentDetail["passesThisMonth"] = {
  guest: 0,
  events: 0,
  eventGuests: 0,
  deliveries: 0,
  walkInsRefused: 0,
};

/** Keyed by the tenant's name, in the order of the artboard's rows. */
const TENANT_EXTRAS: Record<string, PreviewTenantExtras> = {
  "Adaeze Obi": {
    phone: "+2348034127781",
    email: "adaeze.obi@gmail.com",
    visitsThisMonth: 38,
    passesThisMonth: {
      guest: 21,
      events: 1,
      eventGuests: 25,
      deliveries: 12,
      walkInsRefused: 0,
    },
  },
  "Tunde Ojo": {
    phone: "+2348062210043",
    email: null,
    visitsThisMonth: 22,
    passesThisMonth: { ...NO_PASSES, guest: 14, deliveries: 8 },
  },
  "Tunde Adewale": {
    phone: "+2348029931182",
    email: null,
    visitsThisMonth: 41,
    passesThisMonth: {
      ...NO_PASSES,
      guest: 29,
      deliveries: 11,
      walkInsRefused: 1,
    },
  },
  "Tunde Ajayi": {
    phone: "+2348170045520",
    email: null,
    visitsThisMonth: 9,
    passesThisMonth: { ...NO_PASSES, guest: 6, deliveries: 3 },
  },
};

const TENANT_ORDER = Object.keys(TENANT_EXTRAS);

/** 190 draws a child in Adaeze's household that the unit page does not. */
const HOUSE_12_CHILD: HouseholdMember = {
  name: "Zara Obi",
  phoneMasked: null,
  type: "Child · 9",
  accessRule: "WITH_AN_ADULT",
  status: "ACTIVE",
};

/**
 * Homes drawn on 189 only: a driver whose pass the tenant paused, a
 * tenancy that has ended and a tenant invite still waiting. The tenant of
 * House 18 is not on any artboard; the name is sample data.
 */
interface PreviewExtraHome extends PreviewTenancy {
  status: ResidentStatus;
  phone: string;
  /** Staff whose own pass the tenant paused in the tenant app. */
  pausedStaffNames: string[];
}

function extraHome(
  recordNumber: number,
  homeFields: Pick<
    PreviewExtraHome,
    | "unitLabel"
    | "landlordName"
    | "tenantName"
    | "people"
    | "status"
    | "phone"
    | "since"
  > & { streetName: string } & Partial<
      Pick<PreviewExtraHome, "staff" | "pausedStaffNames" | "activePasses">
    >,
): PreviewExtraHome {
  const { streetName, ...otherFields } = homeFields;
  const isLiving =
    homeFields.status === "ACTIVE" || homeFields.status === "PAUSED";
  return {
    tenancyId: previewId(recordNumber),
    unitId: previewId(recordNumber + 100),
    streetId: previewStreetNamed(streetName).id,
    staffCount: homeFields.staff?.length ?? 0,
    inviteState:
      homeFields.status === "INVITE_WAITING" ? "WAITING" : "ACCEPTED",
    rentStatus: isLiving ? "UP_TO_DATE" : null,
    overdueDays: 0,
    paidUntil: isLiving ? "2027-06-30" : null,
    activePasses: 0,
    household: [],
    staff: [],
    estateBills: [],
    suspension: null,
    pausedStaffNames: [],
    ...otherFields,
  };
}

let extraHomes: PreviewExtraHome[] = [
  extraHome(18, {
    unitLabel: "House 18",
    streetName: "Palm Avenue",
    landlordName: "Musa Bello",
    tenantName: "Halima Yusuf",
    people: 2,
    status: "ACTIVE",
    phone: "+2348051176642",
    since: "2025-04-01",
    activePasses: 1,
    staff: [
      {
        name: "Segun Ola",
        roleLabel: "Driver",
        schedule: "Mon – Fri · 7 am – 7 pm",
        presence: "OUT",
      },
    ],
    pausedStaffNames: ["Segun Ola"],
  }),
  extraHome(2, {
    unitLabel: "Flat 2, Block B",
    streetName: "Oak Close",
    landlordName: "Emeka Okafor",
    tenantName: "Femi Bakare",
    people: 1,
    status: "ENDED",
    phone: "+2348083350917",
    since: "2024-06-01",
  }),
  extraHome(22, {
    unitLabel: "House 22",
    streetName: "Palm Avenue",
    landlordName: "Chioma Nnaji",
    tenantName: "Ngozi Eze",
    people: 1,
    status: "INVITE_WAITING",
    phone: "+2348124409036",
    since: null,
  }),
];

function notFoundError(message: string): { error: ApiError } {
  return { error: { status: 404, code: "NOT_FOUND", message } };
}

/** The homes of the units, in the order the artboard draws their tenants. */
function unitHomes(): PreviewTenancy[] {
  return previewTenancies().sort(
    (firstHome, secondHome) =>
      artboardPosition(firstHome) - artboardPosition(secondHome),
  );
}

/** A tenant the artboard does not draw comes after those it does. */
function artboardPosition(home: PreviewTenancy): number {
  const position = TENANT_ORDER.indexOf(home.tenantName);
  return position === -1 ? TENANT_ORDER.length : position;
}

function isExtraHome(home: PreviewTenancy): home is PreviewExtraHome {
  return "pausedStaffNames" in home;
}

function isPaused(home: PreviewTenancy): boolean {
  return home.suspension?.status === "ACTIVE";
}

function statusOf(home: PreviewTenancy): ResidentStatus {
  if (isExtraHome(home) && home.status !== "ACTIVE") {
    return home.status;
  }
  if (home.inviteState !== "ACCEPTED") {
    return "INVITE_WAITING";
  }
  return isPaused(home) ? "PAUSED" : "ACTIVE";
}

function phoneOf(home: PreviewTenancy): string | undefined {
  return isExtraHome(home) ? home.phone : TENANT_EXTRAS[home.tenantName]?.phone;
}

/* ------------------------------------------------------------------ */
/* 189 · Residents                                                     */
/* ------------------------------------------------------------------ */

function tenantRowOf(home: PreviewTenancy): ResidentRow {
  const status = statusOf(home);
  const isLiving = status === "ACTIVE" || status === "PAUSED";
  return {
    tenancyId: home.tenancyId,
    unitId: home.unitId,
    name: home.tenantName,
    role: "Tenant",
    phone: phoneOf(home),
    unitLabel: home.unitLabel,
    landlordName: home.landlordName,
    household: isLiving ? home.people : 0,
    visitsThisMonth: isLiving
      ? (TENANT_EXTRAS[home.tenantName]?.visitsThisMonth ?? 0)
      : 0,
    status,
  };
}

function staffRowsOf(home: PreviewTenancy): ResidentRow[] {
  const pausedStaffNames = isExtraHome(home) ? home.pausedStaffNames : [];
  return home.staff.map((staffMember) => ({
    tenancyId: home.tenancyId,
    unitId: home.unitId,
    name: staffMember.name,
    role: staffMember.roleLabel,
    unitLabel: home.unitLabel,
    landlordName: home.landlordName,
    household: 0,
    visitsThisMonth: 0,
    // A staff row is paused by its tenant's own "Pause pass" only; the
    // estate's pause is on the household's row (estate PRD OQ-40).
    status: pausedStaffNames.includes(staffMember.name) ? "PAUSED" : "ACTIVE",
  }));
}

/**
 * The rows of a tab. "Households" is drawn as on the artboard, which shows
 * one row of each status (four tenants, a paused driver, an ended tenancy
 * and a waiting invite) rather than tenancies only.
 */
function rowsOfTab(tab: ResidentListQuery["tab"]): ResidentRow[] {
  const unitTenantRows = unitHomes()
    .filter((home) => home.inviteState === "ACCEPTED")
    .map(tenantRowOf);
  const extraTenantRows = extraHomes.map(tenantRowOf);
  const staffRows = [...extraHomes, ...unitHomes()].flatMap(staffRowsOf);
  const pausedStaffRows = staffRows.filter(
    (staffRow) => staffRow.status === "PAUSED",
  );
  const allTenantRows = [...unitTenantRows, ...extraTenantRows];

  if (tab === "STAFF") {
    return staffRows;
  }
  if (tab === "PAUSED") {
    return [
      ...allTenantRows.filter((tenantRow) => tenantRow.status === "PAUSED"),
      ...pausedStaffRows,
    ];
  }
  if (tab === "ENDED") {
    return allTenantRows.filter((tenantRow) => tenantRow.status === "ENDED");
  }
  return [
    ...unitTenantRows,
    ...pausedStaffRows.filter((staffRow) =>
      extraHomes.some((home) => home.tenancyId === staffRow.tenancyId),
    ),
    ...extraTenantRows.filter((tenantRow) => tenantRow.status !== "ACTIVE"),
  ];
}

function streetIdOf(residentRow: ResidentRow): string | undefined {
  return [...unitHomes(), ...extraHomes].find(
    (home) => home.tenancyId === residentRow.tenancyId,
  )?.streetId;
}

export function previewResidentList(
  residentListQuery: ResidentListQuery,
): ResidentListResponse {
  const searchText = residentListQuery.search.trim().toLowerCase();
  const searchDigits = searchText.replace(/\D/g, "");
  const matchingRows = rowsOfTab(residentListQuery.tab).filter(
    (residentRow) => {
      const matchesSearch =
        searchText === "" ||
        residentRow.name.toLowerCase().includes(searchText) ||
        residentRow.unitLabel.toLowerCase().includes(searchText) ||
        (searchDigits !== "" &&
          Boolean(residentRow.phone?.includes(searchDigits)));
      const matchesStreet =
        residentListQuery.streetId === "" ||
        streetIdOf(residentRow) === residentListQuery.streetId;
      return matchesSearch && matchesStreet;
    },
  );

  const pausedCount = rowsOfTab("PAUSED").length;
  const isFiltered = searchText !== "" || residentListQuery.streetId !== "";
  const artboardTotals: Record<ResidentListQuery["tab"], number> = {
    HOUSEHOLDS: ARTBOARD_RESIDENT_COUNT,
    STAFF: ARTBOARD_STAFF_COUNT,
    PAUSED: pausedCount,
    ENDED: ARTBOARD_ENDED_COUNT,
  };
  const firstRowIndex = (residentListQuery.page - 1) * PREVIEW_ROWS_PER_PAGE;
  const pageOfRows = matchingRows.slice(
    firstRowIndex,
    firstRowIndex + PREVIEW_ROWS_PER_PAGE,
  );
  return {
    // Pages past the rows held here repeat the first page.
    items:
      pageOfRows.length > 0
        ? pageOfRows
        : matchingRows.slice(0, PREVIEW_ROWS_PER_PAGE),
    page: residentListQuery.page,
    size: PREVIEW_ROWS_PER_PAGE,
    total: isFiltered
      ? matchingRows.length
      : artboardTotals[residentListQuery.tab],
    tabCounts: {
      households: ARTBOARD_HOUSEHOLD_COUNT,
      staff: ARTBOARD_STAFF_COUNT,
      paused: pausedCount,
      ended: ARTBOARD_ENDED_COUNT,
    },
    summary: {
      residents: ARTBOARD_RESIDENT_TOTAL,
      households: ARTBOARD_HOUSEHOLD_COUNT,
    },
  };
}

/* ------------------------------------------------------------------ */
/* 190 · Adaeze Obi — resident detail                                  */
/* ------------------------------------------------------------------ */

function findHome(tenancyId: string): PreviewTenancy | undefined {
  return [...unitHomes(), ...extraHomes].find(
    (home) => home.tenancyId === tenancyId,
  );
}

/** "Mon – Sat, 8 am – 5 pm" on the unit page is "Mon – Sat · 8 am – 5 pm" here. */
function scheduleAsDrawn(schedule: string): string {
  const scheduleText = schedule.replace(", ", " · ");
  return scheduleText.charAt(0).toUpperCase() + scheduleText.slice(1);
}

function tenantStatusOf(
  home: PreviewTenancy,
): ResidentDetail["tenant"]["status"] {
  const status = statusOf(home);
  if (status === "INVITE_WAITING") {
    return "INVITED";
  }
  return status === "ENDED" ? "ENDED" : "ACTIVE";
}

export function previewResidentDetail(
  tenancyId: string,
): PreviewResult<ResidentDetail> {
  const home = findHome(tenancyId);
  if (!home) {
    return notFoundError("This resident is no longer on the list.");
  }
  const isLiving = tenantStatusOf(home) === "ACTIVE";
  const tenantExtras = TENANT_EXTRAS[home.tenantName];
  return {
    data: {
      tenant: {
        tenancyId: home.tenancyId,
        name: home.tenantName,
        unitId: home.unitId,
        unitLabel: home.unitLabel,
        landlordName: home.landlordName,
        since: home.since,
        status: tenantStatusOf(home),
        rentStatus: isLiving ? home.rentStatus : null,
        overdueDays: isLiving ? home.overdueDays || null : null,
        paidUntil: isLiving ? home.paidUntil : null,
      },
      household: isLiving
        ? [
            ...home.household,
            ...(home.unitLabel === HOUSE_12_LABEL ? [HOUSE_12_CHILD] : []),
          ]
        : [],
      staff: isLiving
        ? home.staff.map((staffMember) => ({
            ...staffMember,
            schedule: scheduleAsDrawn(staffMember.schedule),
          }))
        : [],
      passesThisMonth: tenantExtras?.passesThisMonth ?? NO_PASSES,
      contact: {
        phone: phoneOf(home),
        email: tenantExtras?.email ?? null,
      },
      moneyWithEstate: isLiving ? home.estateBills : [],
      suspension: isPaused(home) ? home.suspension : null,
    },
  };
}

/* ------------------------------------------------------------------ */
/* 191 · suspend access, and "Resume access"                           */
/* ------------------------------------------------------------------ */

let nextSuspensionNumber = 500;

function storeSuspension(
  home: PreviewTenancy,
  suspension: AccessSuspension | null,
) {
  if (isExtraHome(home)) {
    extraHomes = extraHomes.map((extraHomeRecord) =>
      extraHomeRecord.tenancyId === home.tenancyId
        ? { ...extraHomeRecord, suspension }
        : extraHomeRecord,
    );
    return;
  }
  setPreviewUnitSuspension(home.unitId, suspension);
}

export function previewPauseGateAccess({
  unitId,
  reason,
  note,
  until,
  notifyLandlord,
}: AccessSuspensionCreate): PreviewResult<AccessSuspensionCreateResponse> {
  const home = [...unitHomes(), ...extraHomes].find(
    (previewHome) => previewHome.unitId === unitId,
  );
  if (!home) {
    return notFoundError("This unit no longer exists.");
  }
  if (isPaused(home)) {
    return {
      error: {
        status: 409,
        code: "ACCESS_ALREADY_PAUSED",
        message: "Gate access for this household is already paused.",
      },
    };
  }
  nextSuspensionNumber += 1;
  const suspension: AccessSuspension = {
    id: previewId(nextSuspensionNumber),
    unitId: home.unitId,
    tenancyId: home.tenancyId,
    reason,
    note,
    untilAt: until ?? null,
    notifyLandlord,
    status: "ACTIVE",
    liftedBy: null,
    liftedAt: null,
    createdAt: new Date().toISOString(),
  };
  storeSuspension(home, suspension);
  return { data: { suspension, passesAffected: home.activePasses } };
}

export function previewLiftAccessSuspension(
  suspensionId: string,
): PreviewResult<AccessSuspension> {
  const home = [...unitHomes(), ...extraHomes].find(
    (previewHome) => previewHome.suspension?.id === suspensionId,
  );
  if (!home?.suspension) {
    return notFoundError("This pause was already lifted.");
  }
  const liftedSuspension: AccessSuspension = {
    ...home.suspension,
    status: "LIFTED",
    liftedBy: { userId: null, name: MANAGER_NAME },
    liftedAt: new Date().toISOString(),
  };
  storeSuspension(home, null);
  return { data: liftedSuspension };
}
