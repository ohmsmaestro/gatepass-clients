/**
 * Design preview of People & property: the units and landlords drawn on
 * 181 · Houses & units, 182 · House 12 — unit detail, 185 · Landlords and
 * 186 · Emeka Okafor — landlord detail, kept in memory so an added unit or
 * a sent, resent or cancelled invite shows on the pages that list it.
 * The refusals follow the contract (`UNIT_LABEL_TAKEN`, `UNIT_HAS_LANDLORD`,
 * `INVITE_ALREADY_WAITING`, `INVITE_NOT_RESENDABLE`, the resend limit).
 *
 * Nothing here holds a rent amount or a payout detail: the estate never
 * receives one.
 */
import { addDaysToDayKey, todayDayKey } from "@gatepass/core";
import { DESIGN_PREVIEW_SESSION } from "./auth";
import type { ApiError } from "./client/request";
import type {
  LandlordDetail,
  LandlordInvite,
  LandlordInviteCreateRequest,
  LandlordInviteCreateResponse,
  LandlordListQuery,
  LandlordListResponse,
  LandlordRow,
  LandlordStatus,
} from "./interfaces/landlords";
import type { AccessSuspension } from "./interfaces/residents";
import type {
  GateActivityResponse,
  GateActivityRow,
  HouseholdMember,
  HouseholdStaff,
  InviteState,
  LandlordIdentity,
  RentStatus,
  ServiceChargeState,
  Unit,
  UnitCreateRequest,
  UnitDetail,
  UnitEstateBill,
  UnitKind,
  UnitListQuery,
  UnitListResponse,
  UnitRow,
  UnitUpdate,
} from "./interfaces/units";
import {
  findPreviewBand,
  findPreviewStreet,
  previewBlockNamed,
  previewStreetNamed,
} from "./reference";

/** Either the answer or the refusal, as the platform would give it. */
export type PreviewResult<ResponseData> =
  { data: ResponseData } | { error: ApiError };

const LAGOS_OFFSET = "+01:00";
const INVITE_LIFETIME_DAYS = 7;
const REMINDER_AFTER_DAYS = 3;
const RESENDS_ALLOWED_PER_DAY = 3;
const STANDARD_BAND_ID = "00000000-0000-4000-8000-0000000ba4d1";
const STANDARD_CHARGE_KOBO = 7_500_000;
const MANAGER_NAME = "Funmi Adeyemi";

/** Rows of a page on the artboards (the platform's own default is 25). */
const PREVIEW_ROWS_PER_PAGE = 6;

/* The artboards' totals: 86 units and 41 landlords, of which six are drawn. */
const ARTBOARD_UNIT_COUNT = 86;
const ARTBOARD_HOUSE_COUNT = 52;
/** ₦1.43m owed on service charge, in kobo. */
const ARTBOARD_SERVICE_CHARGE_OWED_KOBO = 143_000_000;
const ARTBOARD_OCCUPIED_COUNT = 78;
const ARTBOARD_OWING_COUNT = 19;
const ARTBOARD_RENT_OVERDUE_COUNT = 4;
/** Not on the artboard: the overdue days of the preview's overdue unit. */
const ARTBOARD_LONGEST_OVERDUE_DAYS = 20;
const ARTBOARD_LANDLORD_COUNT = 41;
const ARTBOARD_ACTIVE_LANDLORD_COUNT = 38;
const ARTBOARD_UNITS_COVERED = 84;
/** Invites the artboard counts ("Invites 3") beyond the two rows it draws. */
const INVITES_NOT_DRAWN = 1;

function previewId(groupCode: string, recordNumber: number): string {
  return `00000000-0000-4000-8000-0000${groupCode}${String(recordNumber).padStart(6, "0")}`;
}

/** Front desk holds no Money area: the platform leaves the estate bills out. */
function previewRoleSeesMoney(): boolean {
  return Boolean(
    DESIGN_PREVIEW_SESSION.memberships.estates[0]?.areas.includes("MONEY"),
  );
}

/** The identity method (BVN / NIN) is sent to estate managers only. */
function identityFor(identity: LandlordIdentity): LandlordIdentity {
  return DESIGN_PREVIEW_SESSION.memberships.estates[0]?.role ===
    "ESTATE_MANAGER"
    ? identity
    : { ...identity, method: null };
}

function daysAgoTimestamp(dayCount: number): string {
  return `${addDaysToDayKey(todayDayKey(), -dayCount)}T10:12:00${LAGOS_OFFSET}`;
}

/** Invites end at 11:59 pm Lagos time, seven days after they are sent. */
function inviteExpiryFrom(sentDayKey: string): string {
  return `${addDaysToDayKey(sentDayKey, INVITE_LIFETIME_DAYS)}T23:59:00${LAGOS_OFFSET}`;
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

interface PreviewTenant {
  tenancyId: string;
  name: string;
  people: number;
  staff: number;
  inviteState: InviteState;
  since: string | null;
}

interface PreviewUnitRecord {
  unit: Unit;
  landlordId: string | null;
  tenant: PreviewTenant | null;
  serviceCharge: ServiceChargeState;
  rentStatus: RentStatus | null;
  overdueDays: number;
  paidUntil: string | null;
  activePasses: number;
  household: HouseholdMember[];
  staff: HouseholdStaff[];
  levies: UnitEstateBill[];
  hasVisits: boolean;
  /** The pause of gate access in force (191 · suspend access); none when left out. */
  suspension?: AccessSuspension | null;
}

interface PreviewLandlordUnit {
  /** Missing for a unit that is not among the rows held here. */
  unitId?: string;
  label: string;
}

interface PreviewLandlordRecord {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  units: PreviewLandlordUnit[];
  tenants: number;
  identity: LandlordIdentity;
  caretaker: { name: string; phoneMasked: string } | null;
  status: LandlordStatus;
  invitedAt: string;
  joinedOn: string | null;
  /** The open or expired invite of a landlord who has not joined. */
  invite: LandlordInvite | null;
  resendCount: number;
  history: { at: string; text: string }[];
}

let nextUnitNumber = 100;
let nextLandlordNumber = 100;
let nextInviteNumber = 100;

function buildUnit(
  unitNumber: number,
  unitFields: {
    label: string;
    kind: UnitKind;
    houseNumber: string | null;
    flatNumber: string | null;
    blockName: string | null;
    streetName: string;
    bedrooms: number;
    parkingSpaces: number | null;
    bandId: string;
    addedOn: string;
    occupancy: Unit["occupancy"];
  },
): Unit {
  const street = previewStreetNamed(unitFields.streetName);
  return {
    id: previewId("a1", unitNumber),
    label: unitFields.label,
    kind: unitFields.kind,
    houseNumber: unitFields.houseNumber,
    flatNumber: unitFields.flatNumber,
    blockId: unitFields.blockName
      ? previewBlockNamed(unitFields.blockName).id
      : null,
    streetId: street.id,
    street: street.name,
    bedrooms: unitFields.bedrooms,
    parkingSpaces: unitFields.parkingSpaces,
    bandId: unitFields.bandId,
    bandName: findPreviewBand(unitFields.bandId)?.name ?? "Standard",
    tags: [],
    landlordProfileId: null,
    occupancy: unitFields.occupancy,
    dialCode: String(unitNumber).padStart(4, "0"),
    addedOn: unitFields.addedOn,
    status: "ACTIVE",
    version: 1,
  };
}

const PAID: ServiceChargeState = { status: "PAID", owesKobo: 0 };

function occupiedUnit(
  unitNumber: number,
  unitFields: Pick<Unit, "label" | "kind" | "bedrooms"> & {
    streetName: string;
    blockName?: string;
    number: string;
  },
  landlordId: string,
  tenant: Pick<PreviewTenant, "name" | "people" | "staff" | "since">,
  money: Pick<
    PreviewUnitRecord,
    "serviceCharge" | "rentStatus" | "overdueDays" | "paidUntil"
  >,
  activePasses: number,
): PreviewUnitRecord {
  return {
    unit: buildUnit(unitNumber, {
      label: unitFields.label,
      kind: unitFields.kind,
      houseNumber: unitFields.kind === "HOUSE" ? unitFields.number : null,
      flatNumber: unitFields.kind === "FLAT" ? unitFields.number : null,
      blockName: unitFields.blockName ?? null,
      streetName: unitFields.streetName,
      bedrooms: unitFields.bedrooms,
      parkingSpaces: 2,
      bandId: STANDARD_BAND_ID,
      addedOn: "2026-03-02",
      occupancy: "OCCUPIED",
    }),
    landlordId,
    tenant: {
      tenancyId: previewId("7e", unitNumber),
      inviteState: "ACCEPTED",
      ...tenant,
    },
    ...money,
    activePasses,
    household: [],
    staff: [],
    levies: [],
    hasVisits: false,
  };
}

const EMEKA_ID = previewId("1a", 1);
const BOLA_ID = previewId("1a", 2);
const CHIOMA_ID = previewId("1a", 3);
const KUNLE_ID = previewId("1a", 4);
const OLA_ID = previewId("1a", 5);
const HAUWA_ID = previewId("1a", 6);

const HOUSE_12_NUMBER = 12;
const HOUSE_7_NUMBER = 7;
const FLAT_3B_NUMBER = 33;
const HOUSE_21_NUMBER = 21;
const HOUSE_31_NUMBER = 31;
const FLAT_1C_NUMBER = 41;

/** The six rows of 181 · Houses & units. */
let previewUnits: PreviewUnitRecord[] = [
  {
    ...occupiedUnit(
      HOUSE_12_NUMBER,
      {
        label: "House 12",
        kind: "HOUSE",
        number: "12",
        streetName: "Palm Avenue",
        bedrooms: 4,
      },
      EMEKA_ID,
      { name: "Adaeze Obi", people: 3, staff: 2, since: "2024-01-15" },
      {
        serviceCharge: PAID,
        rentStatus: "UP_TO_DATE",
        overdueDays: 0,
        paidUntil: "2028-01-05",
      },
      4,
    ),
    household: [
      {
        name: "Chidi Obi",
        phoneMasked: "+234 805 ••• 1123",
        type: "Household",
        accessRule: "ANY_TIME",
        status: "ACTIVE",
      },
    ],
    staff: [
      {
        name: "Mama Ada",
        roleLabel: "Cleaner",
        schedule: "Mon – Sat, 8 am – 5 pm",
        presence: "INSIDE",
      },
      {
        name: "Musa",
        roleLabel: "Driver",
        schedule: "every day, 6 am – 8 pm",
        presence: "OUT",
      },
    ],
    levies: [
      {
        chargeId: previewId("c4", 2),
        label: "Waste levy Dec",
        amountKobo: 450_000,
        status: "PAID",
        dueOn: "2026-12-15",
        paidOn: null,
        billedTo: "TENANT",
      },
    ],
    hasVisits: true,
  },
  occupiedUnit(
    HOUSE_7_NUMBER,
    {
      label: "House 7",
      kind: "HOUSE",
      number: "7",
      streetName: "Palm Avenue",
      bedrooms: 3,
    },
    BOLA_ID,
    { name: "Tunde Ojo", people: 4, staff: 0, since: "2025-02-01" },
    {
      serviceCharge: { status: "OWES", owesKobo: STANDARD_CHARGE_KOBO },
      rentStatus: "UP_TO_DATE",
      overdueDays: 0,
      paidUntil: "2027-01-31",
    },
    2,
  ),
  occupiedUnit(
    FLAT_3B_NUMBER,
    {
      label: "Flat 3, Block B",
      kind: "FLAT",
      number: "3",
      blockName: "Block B",
      streetName: "Oak Close",
      bedrooms: 2,
    },
    EMEKA_ID,
    { name: "Tunde Ajayi", people: 1, staff: 0, since: "2025-06-01" },
    {
      serviceCharge: PAID,
      rentStatus: "OVERDUE",
      overdueDays: 20,
      paidUntil: "2026-12-04",
    },
    1,
  ),
  occupiedUnit(
    HOUSE_21_NUMBER,
    {
      label: "House 21",
      kind: "HOUSE",
      number: "21",
      streetName: "Palm Avenue",
      bedrooms: 4,
    },
    CHIOMA_ID,
    { name: "Tunde Adewale", people: 2, staff: 1, since: "2025-09-01" },
    {
      serviceCharge: PAID,
      rentStatus: "UP_TO_DATE",
      overdueDays: 0,
      paidUntil: "2027-08-31",
    },
    3,
  ),
  {
    unit: buildUnit(HOUSE_31_NUMBER, {
      label: "House 31",
      kind: "HOUSE",
      houseNumber: "31",
      flatNumber: null,
      blockName: null,
      streetName: "Cedar Road",
      bedrooms: 5,
      parkingSpaces: 3,
      bandId: STANDARD_BAND_ID,
      addedOn: "2026-03-02",
      occupancy: "VACANT",
    }),
    landlordId: HAUWA_ID,
    tenant: null,
    serviceCharge: { status: "OWNER_BILLED", owesKobo: STANDARD_CHARGE_KOBO },
    rentStatus: null,
    overdueDays: 0,
    paidUntil: null,
    activePasses: 0,
    household: [],
    staff: [],
    levies: [],
    hasVisits: false,
  },
  {
    unit: buildUnit(FLAT_1C_NUMBER, {
      label: "Flat 1, Block C",
      kind: "FLAT",
      houseNumber: null,
      flatNumber: "1",
      blockName: "Block C",
      streetName: "Oak Close",
      bedrooms: 3,
      parkingSpaces: 1,
      bandId: STANDARD_BAND_ID,
      addedOn: "2026-03-02",
      occupancy: "VACANT",
    }),
    landlordId: KUNLE_ID,
    tenant: {
      tenancyId: previewId("7e", FLAT_1C_NUMBER),
      name: "Ngozi Eze",
      people: 0,
      staff: 0,
      inviteState: "WAITING",
      since: null,
    },
    serviceCharge: PAID,
    rentStatus: null,
    overdueDays: 0,
    paidUntil: null,
    activePasses: 0,
    household: [],
    staff: [],
    levies: [],
    hasVisits: false,
  },
];

function joinedLandlord(
  landlordFields: Pick<
    PreviewLandlordRecord,
    "id" | "name" | "phone" | "email" | "units" | "tenants" | "status"
  > &
    Partial<Pick<PreviewLandlordRecord, "caretaker" | "history">>,
): PreviewLandlordRecord {
  const isVerified = landlordFields.status === "ACTIVE";
  return {
    caretaker: null,
    history: [
      { at: "2026-03-03T11:20:00+01:00", text: "Joined and verified identity" },
      { at: "2026-03-03T09:00:00+01:00", text: `Invited by ${MANAGER_NAME}` },
    ],
    ...landlordFields,
    identity: isVerified
      ? { status: "VERIFIED", method: "BVN" }
      : { status: "PENDING", method: null },
    invitedAt: "2026-03-03T09:00:00+01:00",
    joinedOn: "2026-03-03",
    invite: null,
    resendCount: 0,
  };
}

function invitedLandlord(
  landlordFields: Pick<
    PreviewLandlordRecord,
    "id" | "name" | "phone" | "email" | "units"
  >,
  invitedDaysAgo: number,
  inviteCode: string,
): PreviewLandlordRecord {
  const sentDayKey = addDaysToDayKey(todayDayKey(), -invitedDaysAgo);
  const isExpired = invitedDaysAgo > INVITE_LIFETIME_DAYS;
  nextInviteNumber += 1;
  return {
    ...landlordFields,
    tenants: 0,
    identity: { status: "NOT_STARTED", method: null },
    caretaker: null,
    status: "INVITED",
    invitedAt: daysAgoTimestamp(invitedDaysAgo),
    joinedOn: null,
    invite: {
      id: previewId("1f", nextInviteNumber),
      code: inviteCode,
      url: `https://gatepass.ng/i/${inviteCode}`,
      expiresAt: inviteExpiryFrom(sentDayKey),
      status: isExpired ? "EXPIRED" : "WAITING",
      sentAt: daysAgoTimestamp(invitedDaysAgo),
      remindersSent: invitedDaysAgo >= REMINDER_AFTER_DAYS ? 1 : 0,
    },
    resendCount: 0,
    history: [
      {
        at: daysAgoTimestamp(invitedDaysAgo),
        text: `Invited by ${MANAGER_NAME}`,
      },
    ],
  };
}

/** The six rows of 185 · Landlords. */
let previewLandlords: PreviewLandlordRecord[] = [
  joinedLandlord({
    id: EMEKA_ID,
    name: "Emeka Okafor",
    phone: "+2348025550147",
    email: "emeka.okafor@gmail.com",
    units: [
      { unitId: previewId("a1", HOUSE_12_NUMBER), label: "House 12" },
      { unitId: previewId("a1", FLAT_3B_NUMBER), label: "Flat 3, Block B" },
    ],
    tenants: 2,
    status: "ACTIVE",
    caretaker: { name: "Sunday Eze", phoneMasked: "+234 811 ••• 3302" },
    // The tenant-invite line carries no rent amount (estate PRD OQ-01).
    history: [
      { at: "2026-06-10T14:05:00+01:00", text: "Added a caretaker" },
      {
        at: "2026-03-04T16:40:00+01:00",
        text: "Invited Adaeze Obi · House 12",
      },
      { at: "2026-03-03T11:20:00+01:00", text: "Joined and verified identity" },
      { at: "2026-03-03T09:00:00+01:00", text: `Invited by ${MANAGER_NAME}` },
    ],
  }),
  joinedLandlord({
    id: BOLA_ID,
    name: "Bola Ahmed",
    phone: "+2348032109981",
    email: null,
    units: [{ unitId: previewId("a1", HOUSE_7_NUMBER), label: "House 7" }],
    tenants: 1,
    status: "ACTIVE",
  }),
  joinedLandlord({
    id: CHIOMA_ID,
    name: "Chioma Nnaji",
    phone: "+2348094412030",
    email: "chioma.nnaji@gmail.com",
    units: [
      { unitId: previewId("a1", HOUSE_21_NUMBER), label: "House 21" },
      { label: "House 22" },
    ],
    tenants: 2,
    status: "ACTIVE",
  }),
  joinedLandlord({
    id: KUNLE_ID,
    name: "Kunle Ade",
    phone: "+2348167740921",
    email: null,
    units: [
      { unitId: previewId("a1", FLAT_1C_NUMBER), label: "Flat 1, Block C" },
    ],
    tenants: 0,
    status: "JOINED",
  }),
  invitedLandlord(
    {
      id: OLA_ID,
      name: "Ola Odu",
      phone: "+2348053004412",
      email: "ola.odu@gmail.com",
      units: [{ label: "House 40" }],
    },
    2,
    "PLM-4K7Q",
  ),
  invitedLandlord(
    {
      id: HAUWA_ID,
      name: "Hauwa Bello",
      phone: "+2349031187720",
      email: null,
      units: [{ unitId: previewId("a1", HOUSE_31_NUMBER), label: "House 31" }],
    },
    9,
    "PLM-9T2C",
  ),
];

let addedUnitCount = 0;
let addedLandlordCount = 0;
let cancelledInviteCount = 0;

function findLandlord(landlordId: string | null) {
  return previewLandlords.find((landlord) => landlord.id === landlordId);
}

/** A landlord whose invite has expired does not hold the unit. */
function holdsUnits(landlord: PreviewLandlordRecord | undefined): boolean {
  return landlord !== undefined && landlord.invite?.status !== "EXPIRED";
}

function notFoundError(message: string): { error: ApiError } {
  return { error: { status: 404, code: "NOT_FOUND", message } };
}

/* ------------------------------------------------------------------ */
/* Units                                                               */
/* ------------------------------------------------------------------ */

function unitRowOf(unitRecord: PreviewUnitRecord): UnitRow {
  const landlord = findLandlord(unitRecord.landlordId);
  return {
    id: unitRecord.unit.id,
    label: unitRecord.unit.label,
    street: unitRecord.unit.street,
    bedrooms: unitRecord.unit.bedrooms,
    landlord: landlord
      ? {
          id: landlord.id,
          name: landlord.name,
          identity: identityFor(landlord.identity),
          inviteState: landlord.invite ? landlord.invite.status : "ACCEPTED",
        }
      : null,
    tenant: unitRecord.tenant
      ? {
          tenancyId: unitRecord.tenant.tenancyId,
          name: unitRecord.tenant.name,
          people: unitRecord.tenant.people,
          staff: unitRecord.tenant.staff,
          inviteState: unitRecord.tenant.inviteState,
        }
      : null,
    occupancy: unitRecord.unit.occupancy,
    ...(previewRoleSeesMoney()
      ? { serviceCharge: unitRecord.serviceCharge }
      : {}),
    rentStatus: unitRecord.rentStatus,
    activePasses: unitRecord.activePasses,
  };
}

function matchesUnitQuery(
  unitRecord: PreviewUnitRecord,
  unitListQuery: UnitListQuery,
): boolean {
  const landlord = findLandlord(unitRecord.landlordId);
  const searchText = unitListQuery.search.trim().toLowerCase();
  const matchesSearch =
    searchText === "" ||
    [unitRecord.unit.label, landlord?.name, unitRecord.tenant?.name].some(
      (searchedText) => searchedText?.toLowerCase().includes(searchText),
    );
  const matchesTab =
    unitListQuery.tab === "ALL" ||
    (unitListQuery.tab === "OCCUPIED" &&
      unitRecord.unit.occupancy === "OCCUPIED") ||
    (unitListQuery.tab === "VACANT" &&
      unitRecord.unit.occupancy === "VACANT") ||
    (unitListQuery.tab === "OWES_SERVICE_CHARGE" &&
      unitRecord.serviceCharge.status === "OWES");
  const matchesStreet =
    unitListQuery.streetId === "" ||
    unitRecord.unit.streetId === unitListQuery.streetId;
  const matchesLandlord = !unitListQuery.noLandlord || !holdsUnits(landlord);
  return matchesSearch && matchesTab && matchesStreet && matchesLandlord;
}

function unassignedUnitCount(): number {
  return previewUnits.filter(
    (unitRecord) => !holdsUnits(findLandlord(unitRecord.landlordId)),
  ).length;
}

/** The estate's unit total, for the sidebar estate card. */
export function previewUnitCount(): number {
  return ARTBOARD_UNIT_COUNT + addedUnitCount;
}

export function previewUnitList(
  unitListQuery: UnitListQuery,
): UnitListResponse {
  const matchingUnits = previewUnits.filter((unitRecord) =>
    matchesUnitQuery(unitRecord, unitListQuery),
  );
  const isFiltered =
    unitListQuery.search.trim() !== "" ||
    unitListQuery.tab !== "ALL" ||
    unitListQuery.streetId !== "" ||
    unitListQuery.noLandlord;
  const firstRowIndex = (unitListQuery.page - 1) * PREVIEW_ROWS_PER_PAGE;
  const pageOfUnits = matchingUnits.slice(
    firstRowIndex,
    firstRowIndex + PREVIEW_ROWS_PER_PAGE,
  );
  return {
    // Pages past the rows held here repeat the first page.
    items: (pageOfUnits.length > 0
      ? pageOfUnits
      : matchingUnits.slice(0, PREVIEW_ROWS_PER_PAGE)
    ).map(unitRowOf),
    page: unitListQuery.page,
    size: PREVIEW_ROWS_PER_PAGE,
    total: isFiltered
      ? matchingUnits.length
      : ARTBOARD_UNIT_COUNT + addedUnitCount,
    stats: {
      units: ARTBOARD_UNIT_COUNT + addedUnitCount,
      occupied: ARTBOARD_OCCUPIED_COUNT,
      vacant: ARTBOARD_UNIT_COUNT - ARTBOARD_OCCUPIED_COUNT + addedUnitCount,
      owesServiceCharge: ARTBOARD_OWING_COUNT,
      noLandlord: unassignedUnitCount(),
      // 181 · Houses & units: "Rent overdue 4"; status only, no amount.
      rentOverdue: ARTBOARD_RENT_OVERDUE_COUNT,
      longestOverdueDays: ARTBOARD_LONGEST_OVERDUE_DAYS,
      // 181 · Houses & units: "52 houses · 34 flats" and "₦1.43m".
      houses: ARTBOARD_HOUSE_COUNT,
      flats: ARTBOARD_UNIT_COUNT - ARTBOARD_HOUSE_COUNT,
      ...(previewRoleSeesMoney()
        ? { serviceChargeOwedKobo: ARTBOARD_SERVICE_CHARGE_OWED_KOBO }
        : {}),
    } as UnitListResponse["stats"],
  };
}

function serviceChargeBillsOf(unitRecord: PreviewUnitRecord): UnitEstateBill[] {
  if (unitRecord.unit.addedOn === todayDayKey()) {
    return [];
  }
  const isPaid = unitRecord.serviceCharge.status === "PAID";
  return [
    {
      chargeId: previewId("c4", 1),
      label: "Service charge Q1",
      amountKobo: STANDARD_CHARGE_KOBO,
      status: isPaid ? "PAID" : "OPEN",
      dueOn: "2027-01-01",
      paidOn: isPaid ? "2026-12-16" : null,
      billedTo:
        unitRecord.serviceCharge.status === "OWNER_BILLED"
          ? holdsUnits(findLandlord(unitRecord.landlordId))
            ? "LANDLORD"
            : "OWNER_UNASSIGNED"
          : "TENANT",
    },
  ];
}

/**
 * House 7 is the sample unit with records at the gate: one incident and
 * the watchlist entry that came from it, so the "Gate access" card's
 * links can be seen. Every other unit has none, as artboard 182 draws.
 */
const HOUSE_7_INCIDENT_LINKS = [
  {
    id: "00000000-0000-4000-8000-00001d000412",
    reference: "INC-0412",
    title: "Refused to give ID",
    status: "OPEN",
  },
];
const HOUSE_7_WATCHLIST_LINKS = [
  {
    id: "00000000-0000-4000-8000-0000a7000001",
    label: "Dispatch rider (unknown)",
  },
];

function unitDetailOf(unitRecord: PreviewUnitRecord): UnitDetail {
  const landlord = findLandlord(unitRecord.landlordId);
  const hasGateRecords = unitRecord.unit.label === "House 7";
  return {
    people: {
      landlord: landlord
        ? {
            id: landlord.id,
            name: landlord.name,
            phone: landlord.phone,
            identity: identityFor(landlord.identity),
            status: landlord.status,
          }
        : null,
      tenant: unitRecord.tenant
        ? {
            tenancyId: unitRecord.tenant.tenancyId,
            name: unitRecord.tenant.name,
            since: unitRecord.tenant.since,
            inviteState: unitRecord.tenant.inviteState,
          }
        : null,
      household: unitRecord.household,
      staff: unitRecord.staff,
    },
    visitsThisMonth: unitRecord.hasVisits ? PREVIEW_VISITS.length : 0,
    unit: { ...unitRecord.unit, landlordProfileId: landlord?.id ?? null },
    money: {
      ...(previewRoleSeesMoney()
        ? {
            serviceCharge: serviceChargeBillsOf(unitRecord),
            levies: unitRecord.levies,
          }
        : {}),
      rent: {
        status: unitRecord.rentStatus,
        paidUntil: unitRecord.paidUntil,
        overdueDays: unitRecord.overdueDays,
      },
    },
    gateAccess: {
      activePasses: unitRecord.activePasses,
      incidents: hasGateRecords ? HOUSE_7_INCIDENT_LINKS.length : 0,
      watchlist: hasGateRecords ? HOUSE_7_WATCHLIST_LINKS.length : 0,
      ...(hasGateRecords
        ? {
            incidentLinks: HOUSE_7_INCIDENT_LINKS,
            watchlistLinks: HOUSE_7_WATCHLIST_LINKS,
          }
        : {}),
      paused: unitRecord.suspension?.status === "ACTIVE",
      suspension: unitRecord.suspension ?? null,
    },
  };
}

export function previewUnitDetail(unitId: string): PreviewResult<UnitDetail> {
  const unitRecord = previewUnits.find(
    (previewUnit) => previewUnit.unit.id === unitId,
  );
  return unitRecord
    ? { data: unitDetailOf(unitRecord) }
    : notFoundError("This unit no longer exists.");
}

function labelTakenError(takenLabels: string[]): { error: ApiError } {
  return {
    error: {
      status: 409,
      code: "UNIT_LABEL_TAKEN",
      message: "A unit with this label already exists.",
      details: [{ labels: takenLabels }],
    },
  };
}

function isLabelTaken(unitLabel: string, exceptUnitId?: string): boolean {
  return previewUnits.some(
    (unitRecord) =>
      unitRecord.unit.id !== exceptUnitId &&
      unitRecord.unit.label.toLowerCase() === unitLabel.toLowerCase(),
  );
}

/** "40", "9A" and "House 40" are all the unit "House 40". */
function houseLabelOf(houseNumber: string): string {
  return `House ${houseNumber.trim().replace(/^house\s+/i, "")}`;
}

export function previewCreateUnits(
  unitRequest: UnitCreateRequest,
): PreviewResult<Unit[]> {
  const street = unitRequest.streetName
    ? previewStreetNamed(unitRequest.streetName)
    : findPreviewStreet(unitRequest.streetId ?? "");
  const blockName = unitRequest.block?.trim() ?? "";
  const requestedUnits =
    unitRequest.kind === "HOUSE"
      ? [
          {
            label: houseLabelOf(unitRequest.houseNumber ?? ""),
            houseNumber: (unitRequest.houseNumber ?? "")
              .trim()
              .replace(/^house\s+/i, ""),
            flatNumber: null,
          },
        ]
      : (unitRequest.flatNumbers ?? []).map((flatNumber) => ({
          label: `Flat ${flatNumber}, ${blockName}`,
          houseNumber: null,
          flatNumber,
        }));

  const takenLabels = requestedUnits
    .map((requestedUnit) => requestedUnit.label)
    .filter((unitLabel) => isLabelTaken(unitLabel));
  if (takenLabels.length > 0) {
    return labelTakenError(takenLabels);
  }

  const createdRecords = requestedUnits.map((requestedUnit) => {
    nextUnitNumber += 1;
    const createdRecord: PreviewUnitRecord = {
      unit: buildUnit(nextUnitNumber, {
        label: requestedUnit.label,
        kind: unitRequest.kind,
        houseNumber: requestedUnit.houseNumber,
        flatNumber: requestedUnit.flatNumber,
        blockName: unitRequest.kind === "FLAT" ? blockName : null,
        streetName: street?.name ?? "Palm Avenue",
        bedrooms: unitRequest.bedrooms,
        parkingSpaces: unitRequest.parkingSpaces ?? null,
        bandId: unitRequest.bandId,
        addedOn: todayDayKey(),
        occupancy: "VACANT",
      }),
      landlordId: null,
      tenant: null,
      serviceCharge: { status: "OWNER_BILLED", owesKobo: 0 },
      rentStatus: null,
      overdueDays: 0,
      paidUntil: null,
      activePasses: 0,
      household: [],
      staff: [],
      levies: [],
      hasVisits: false,
    };
    return createdRecord;
  });

  previewUnits = [...createdRecords, ...previewUnits];
  addedUnitCount += createdRecords.length;
  return { data: createdRecords.map((createdRecord) => createdRecord.unit) };
}

export function previewUpdateUnit({
  unitId,
  version,
  ...unitRequest
}: UnitUpdate): PreviewResult<UnitDetail> {
  const unitRecord = previewUnits.find(
    (previewUnit) => previewUnit.unit.id === unitId,
  );
  if (!unitRecord) {
    return notFoundError("This unit no longer exists.");
  }
  if (version !== unitRecord.unit.version) {
    return {
      error: {
        status: 409,
        code: "CONFLICT_STALE_VERSION",
        message: "The resource was changed by someone else.",
      },
    };
  }

  const currentUnit = unitRecord.unit;
  const houseNumber =
    unitRequest.houseNumber?.trim().replace(/^house\s+/i, "") ??
    currentUnit.houseNumber;
  const flatNumber = unitRequest.flatNumber?.trim() ?? currentUnit.flatNumber;
  const changedLabel =
    currentUnit.kind === "HOUSE"
      ? houseLabelOf(houseNumber ?? "")
      : currentUnit.label.replace(/^Flat [^,]+/, `Flat ${flatNumber ?? ""}`);
  if (isLabelTaken(changedLabel, unitId)) {
    return labelTakenError([changedLabel]);
  }

  const street = unitRequest.streetId
    ? findPreviewStreet(unitRequest.streetId)
    : undefined;
  const band = unitRequest.bandId
    ? findPreviewBand(unitRequest.bandId)
    : undefined;
  const updatedRecord: PreviewUnitRecord = {
    ...unitRecord,
    unit: {
      ...currentUnit,
      label: changedLabel,
      houseNumber,
      flatNumber,
      streetId: street?.id ?? currentUnit.streetId,
      street: street?.name ?? currentUnit.street,
      bedrooms: unitRequest.bedrooms ?? currentUnit.bedrooms,
      parkingSpaces:
        unitRequest.parkingSpaces === undefined
          ? currentUnit.parkingSpaces
          : unitRequest.parkingSpaces,
      bandId: band?.id ?? currentUnit.bandId,
      bandName: band?.name ?? currentUnit.bandName,
      version: version + 1,
    },
  };
  previewUnits = previewUnits.map((previewUnit) =>
    previewUnit.unit.id === unitId ? updatedRecord : previewUnit,
  );
  for (const landlord of previewLandlords) {
    landlord.units = landlord.units.map((landlordUnit) =>
      landlordUnit.unitId === unitId
        ? { ...landlordUnit, label: changedLabel }
        : landlordUnit,
    );
  }
  return { data: unitDetailOf(updatedRecord) };
}

/* The four rows of "Visits this month" on 182 · House 12 — unit detail. */

function previewVisit(
  visitNumber: number,
  time: string,
  visitFields: Pick<
    GateActivityRow,
    "visitor" | "gate" | "category" | "passTypeLabel" | "detail"
  >,
): GateActivityRow {
  return {
    visitId: previewId("f1", visitNumber),
    eventId: null,
    time,
    unitLabel: "House 12",
    plate: null,
    guard: "Musa A.",
    stayedMinutes: 38,
    status: "Left",
    statusKind: "LEFT",
    leftAt: null,
    incidentReference: null,
    ...visitFields,
  };
}

function todayAt(clockTime: string): string {
  return `${todayDayKey()}T${clockTime}:00${LAGOS_OFFSET}`;
}

const PREVIEW_VISITS: GateActivityRow[] = [
  previewVisit(1, todayAt("14:14"), {
    visitor: "Kemi Bello",
    gate: "Gate 1",
    category: "GUEST",
    passTypeLabel: "Guest",
    detail: null,
  }),
  previewVisit(2, todayAt("13:40"), {
    visitor: "Ada’s 30th · 17 guests",
    gate: "Gate 1",
    category: "EVENT_GUEST",
    passTypeLabel: "Event",
    detail: null,
  }),
  previewVisit(3, todayAt("08:02"), {
    visitor: "Mama Ada",
    gate: "Walk gate",
    category: "STAFF",
    passTypeLabel: "Staff",
    detail: null,
  }),
  previewVisit(4, daysAgoTimestamp(1), {
    visitor: "DHL courier",
    gate: "Gate 2",
    category: "DELIVERY",
    passTypeLabel: "Delivery",
    detail: null,
  }),
];

export function previewUnitVisits(unitId: string): GateActivityResponse {
  const unitRecord = previewUnits.find(
    (previewUnit) => previewUnit.unit.id === unitId,
  );
  const visits = unitRecord?.hasVisits ? PREVIEW_VISITS : [];
  return {
    items: visits,
    page: 1,
    size: visits.length,
    total: visits.length,
    tabCounts: {
      all: visits.length,
      inside: 0,
      walkIns: 0,
      deliveries: 1,
      turnedAway: 0,
    },
    kpis: {
      entries: visits.length,
      changePct: 0,
      insideNow: { visitors: 0, staff: 0, riders: 0 },
      turnedAway: { walkInDeclined: 0, refusedId: 0 },
      avgCheckMs: 0,
      offlinePct: 0,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Landlords                                                           */
/* ------------------------------------------------------------------ */

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function landlordRowOf(landlord: PreviewLandlordRecord): LandlordRow {
  const hasJoined = landlord.invite === null;
  return {
    id: landlord.id,
    name: landlord.name,
    phone: landlord.phone,
    units: landlord.units.map((landlordUnit) => landlordUnit.label),
    tenants: landlord.tenants,
    identity: identityFor(landlord.identity),
    caretaker: landlord.caretaker?.name ?? null,
    status: landlord.status,
    invitedDaysAgo: hasJoined
      ? null
      : Math.floor(
          (Date.now() - new Date(landlord.invitedAt).getTime()) /
            MILLISECONDS_PER_DAY,
        ),
    ...(landlord.invite &&
    (landlord.invite.status === "WAITING" ||
      landlord.invite.status === "EXPIRED")
      ? {
          invite: {
            id: landlord.invite.id,
            url: landlord.invite.url,
            expiresAt: landlord.invite.expiresAt,
            status: landlord.invite.status,
          },
        }
      : {}),
  };
}

/** Landlords with an invite that is waiting or has expired: "Invites 3". */
export function previewPendingLandlordInviteCount(): number {
  return (
    INVITES_NOT_DRAWN +
    previewLandlords.filter((landlord) => landlord.invite !== null).length
  );
}

export function previewLandlordList(
  landlordListQuery: LandlordListQuery,
): LandlordListResponse {
  const searchText = landlordListQuery.search.trim().toLowerCase();
  const searchDigits = searchText.replace(/\D/g, "");
  const matchingLandlords = previewLandlords
    .filter((landlord) => {
      const matchesSearch =
        searchText === "" ||
        landlord.name.toLowerCase().includes(searchText) ||
        (searchDigits !== "" && landlord.phone.includes(searchDigits)) ||
        landlord.units.some((landlordUnit) =>
          landlordUnit.label.toLowerCase().includes(searchText),
        );
      const matchesTab =
        landlordListQuery.tab === "ALL" ||
        (landlordListQuery.tab === "ACTIVE" && landlord.invite === null) ||
        (landlordListQuery.tab === "INVITES" && landlord.invite !== null);
      return matchesSearch && matchesTab;
    })
    .sort((firstLandlord, secondLandlord) => {
      if (landlordListQuery.sort === "name") {
        return firstLandlord.name.localeCompare(secondLandlord.name);
      }
      if (landlordListQuery.sort === "-units") {
        return secondLandlord.units.length - firstLandlord.units.length;
      }
      return 0;
    });

  const isFiltered = searchText !== "" || landlordListQuery.tab !== "ALL";
  const pendingInviteCount = previewPendingLandlordInviteCount();
  const landlordCount =
    ARTBOARD_LANDLORD_COUNT + addedLandlordCount - cancelledInviteCount;
  const firstRowIndex = (landlordListQuery.page - 1) * PREVIEW_ROWS_PER_PAGE;
  const pageOfLandlords = matchingLandlords.slice(
    firstRowIndex,
    firstRowIndex + PREVIEW_ROWS_PER_PAGE,
  );
  return {
    items: (pageOfLandlords.length > 0
      ? pageOfLandlords
      : matchingLandlords.slice(0, PREVIEW_ROWS_PER_PAGE)
    ).map(landlordRowOf),
    page: landlordListQuery.page,
    size: PREVIEW_ROWS_PER_PAGE,
    total: isFiltered ? matchingLandlords.length : landlordCount,
    stats: {
      landlords: landlordCount,
      active: ARTBOARD_ACTIVE_LANDLORD_COUNT,
      invited: pendingInviteCount,
      unitsCovered: ARTBOARD_UNITS_COVERED,
      unitsTotal: ARTBOARD_UNIT_COUNT + addedUnitCount,
      tenantsInvited: 212,
      tenantsWaiting: 6,
      rentUpToDatePct: 95,
      tenancies: ARTBOARD_OCCUPIED_COUNT,
    },
  };
}

export function previewLandlordDetail(
  landlordId: string,
): PreviewResult<LandlordDetail> {
  const landlord = findLandlord(landlordId);
  if (!landlord) {
    return notFoundError("This landlord is no longer on the list.");
  }
  return {
    data: {
      id: landlord.id,
      name: landlord.name,
      status: landlord.status,
      joinedOn: landlord.joinedOn,
      units: landlord.units.map((landlordUnit) => {
        const unitRecord = previewUnits.find(
          (previewUnit) => previewUnit.unit.id === landlordUnit.unitId,
        );
        const hasTenant = unitRecord?.tenant?.inviteState === "ACCEPTED";
        return {
          unitId: landlordUnit.unitId,
          label: landlordUnit.label,
          tenant: hasTenant ? (unitRecord?.tenant?.name ?? null) : null,
          since: hasTenant ? (unitRecord?.tenant?.since ?? null) : null,
          serviceCharge: unitRecord?.serviceCharge ?? PAID,
          rentStatus: unitRecord?.rentStatus ?? null,
          overdueDays: unitRecord?.overdueDays || null,
        };
      }),
      history: landlord.history,
      contact: {
        phone: landlord.phone,
        email: landlord.email,
        identity: identityFor(landlord.identity),
        caretaker: landlord.caretaker,
      },
      withEstate: { vacantUnitChargeKobo: 0, invitedBy: MANAGER_NAME },
    },
  };
}

export function previewAssignLandlordUnits(
  landlordId: string,
  unitIds: string[],
): PreviewResult<LandlordDetail> {
  const landlord = findLandlord(landlordId);
  if (!landlord) {
    return notFoundError("This landlord is no longer on the list.");
  }
  if (landlord.invite !== null) {
    return conflictError(
      "INVALID_STATE_TRANSITION",
      "This landlord has not joined yet. Cancel the invite and invite them again with all their units.",
    );
  }
  const assignedUnits = previewUnits.filter((unitRecord) =>
    unitIds.includes(unitRecord.unit.id),
  );
  const ownedUnitLabels = assignedUnits
    .filter((unitRecord) => holdsUnits(findLandlord(unitRecord.landlordId)))
    .map((unitRecord) => unitRecord.unit.label);
  if (ownedUnitLabels.length > 0) {
    return conflictError(
      "UNIT_HAS_LANDLORD",
      "A unit already has a landlord.",
      [{ units: ownedUnitLabels }],
    );
  }
  for (const unitRecord of assignedUnits) {
    releaseUnit(unitRecord.unit.id);
  }
  previewUnits = previewUnits.map((unitRecord) =>
    unitIds.includes(unitRecord.unit.id)
      ? { ...unitRecord, landlordId }
      : unitRecord,
  );
  previewLandlords = previewLandlords.map((previewLandlord) =>
    previewLandlord.id === landlordId
      ? {
          ...previewLandlord,
          units: [
            ...previewLandlord.units,
            ...assignedUnits.map((unitRecord) => ({
              unitId: unitRecord.unit.id,
              label: unitRecord.unit.label,
            })),
          ],
          history: [
            {
              at: new Date().toISOString(),
              text: `${MANAGER_NAME} assigned ${assignedUnits
                .map((unitRecord) => unitRecord.unit.label)
                .join(", ")}`,
            },
            ...previewLandlord.history,
          ],
        }
      : previewLandlord,
  );
  return previewLandlordDetail(landlordId);
}

function conflictError(
  code: string,
  message: string,
  details?: ApiError["details"],
): { error: ApiError } {
  return { error: { status: 409, code, message, details } };
}

function newInvite(): LandlordInvite {
  nextInviteNumber += 1;
  const inviteCode = `PLM-${(nextInviteNumber * 7919)
    .toString(36)
    .toUpperCase()
    .padStart(4, "7")
    .slice(-4)}`;
  return {
    id: previewId("1f", nextInviteNumber),
    code: inviteCode,
    url: `https://gatepass.ng/i/${inviteCode}`,
    expiresAt: inviteExpiryFrom(todayDayKey()),
    status: "WAITING",
    sentAt: new Date().toISOString(),
    remindersSent: 0,
  };
}

/** A unit leaves the landlord whose invite for it expired. */
function releaseUnit(unitId: string) {
  const landlordCountBefore = previewLandlords.length;
  previewLandlords = previewLandlords
    .map((landlord) => ({
      ...landlord,
      units: landlord.units.filter(
        (landlordUnit) => landlordUnit.unitId !== unitId,
      ),
    }))
    .filter((landlord) => landlord.units.length > 0);
  // A landlord left with no unit is off the list, as after a cancel.
  cancelledInviteCount += landlordCountBefore - previewLandlords.length;
}

export function previewCreateLandlordInvite(
  inviteRequest: LandlordInviteCreateRequest,
): PreviewResult<LandlordInviteCreateResponse> {
  const landlordWithPhone = previewLandlords.find(
    (landlord) => landlord.phone === inviteRequest.phone,
  );
  if (landlordWithPhone && landlordWithPhone.invite === null) {
    return conflictError(
      "INVALID_STATE_TRANSITION",
      "This landlord has already joined.",
    );
  }
  if (landlordWithPhone?.invite?.status === "WAITING") {
    return conflictError(
      "INVITE_ALREADY_WAITING",
      "This landlord already has an invite waiting.",
      [{ landlordId: landlordWithPhone.id }],
    );
  }

  const invitedUnits = previewUnits.filter((unitRecord) =>
    inviteRequest.unitIds.includes(unitRecord.unit.id),
  );
  const ownedUnitLabels = invitedUnits
    .filter((unitRecord) => holdsUnits(findLandlord(unitRecord.landlordId)))
    .map((unitRecord) => unitRecord.unit.label);
  if (ownedUnitLabels.length > 0) {
    return conflictError(
      "UNIT_HAS_LANDLORD",
      "A unit already has a landlord.",
      [{ units: ownedUnitLabels }],
    );
  }

  for (const unitRecord of invitedUnits) {
    releaseUnit(unitRecord.unit.id);
  }
  nextLandlordNumber += 1;
  const invite = newInvite();
  const invitedRecord: PreviewLandlordRecord = {
    id: previewId("1a", nextLandlordNumber),
    name: inviteRequest.fullName,
    phone: inviteRequest.phone,
    email: inviteRequest.email ?? null,
    units: invitedUnits.map((unitRecord) => ({
      unitId: unitRecord.unit.id,
      label: unitRecord.unit.label,
    })),
    tenants: 0,
    identity: { status: "NOT_STARTED", method: null },
    caretaker: null,
    status: "INVITED",
    invitedAt: new Date().toISOString(),
    joinedOn: null,
    invite,
    resendCount: 0,
    history: [
      { at: new Date().toISOString(), text: `Invited by ${MANAGER_NAME}` },
    ],
  };
  previewLandlords = [
    invitedRecord,
    ...previewLandlords.filter(
      (landlord) => landlord.id !== landlordWithPhone?.id,
    ),
  ];
  previewUnits = previewUnits.map((unitRecord) =>
    inviteRequest.unitIds.includes(unitRecord.unit.id)
      ? { ...unitRecord, landlordId: invitedRecord.id }
      : unitRecord,
  );
  if (!landlordWithPhone) {
    addedLandlordCount += 1;
  }

  const firstName = inviteRequest.fullName.trim().split(/\s+/)[0] ?? "";
  const unitLabels = invitedUnits
    .map((unitRecord) => unitRecord.unit.label)
    .join(", ");
  return {
    data: {
      invite,
      messagePreview: `Hello ${firstName}, Palm Estate invites you to manage ${unitLabels} on Gatepass. Tap to join: gatepass.ng/i/${invite.code} · expires in 7 days.`,
      reminderOn: addDaysToDayKey(todayDayKey(), REMINDER_AFTER_DAYS),
    },
  };
}

function findLandlordByInvite(inviteId: string) {
  return previewLandlords.find((landlord) => landlord.invite?.id === inviteId);
}

/** A resend closes the invite and answers a new one: the old link stops working. */
export function previewResendLandlordInvite(
  inviteId: string,
): PreviewResult<LandlordInvite> {
  const landlord = findLandlordByInvite(inviteId);
  if (!landlord) {
    return conflictError(
      "INVITE_NOT_RESENDABLE",
      "This invite was accepted or cancelled.",
    );
  }
  if (landlord.resendCount >= RESENDS_ALLOWED_PER_DAY) {
    return {
      error: {
        status: 429,
        code: "RATE_LIMITED",
        message: "Too many requests.",
        details: [{ retryAfterSeconds: 23 * 60 * 60 }],
      },
    };
  }
  const invite = newInvite();
  landlord.invite = invite;
  landlord.invitedAt = new Date().toISOString();
  landlord.resendCount += 1;
  previewLandlords = [...previewLandlords];
  return { data: invite };
}

/** Cancelling frees the units for another landlord. */
export function previewCancelLandlordInvite(
  inviteId: string,
): PreviewResult<LandlordInvite> {
  const landlord = findLandlordByInvite(inviteId);
  if (!landlord?.invite) {
    return conflictError(
      "INVALID_STATE_TRANSITION",
      "This invite was already accepted or cancelled.",
    );
  }
  const cancelledInvite: LandlordInvite = {
    ...landlord.invite,
    status: "CANCELLED",
  };
  previewLandlords = previewLandlords.filter(
    (previewLandlord) => previewLandlord.id !== landlord.id,
  );
  previewUnits = previewUnits.map((unitRecord) =>
    unitRecord.landlordId === landlord.id
      ? { ...unitRecord, landlordId: null }
      : unitRecord,
  );
  cancelledInviteCount += 1;
  return { data: cancelledInvite };
}

/* ------------------------------------------------------------------ */
/* Tenancies, for the residents preview (189–191)                      */
/* ------------------------------------------------------------------ */

/** One home as the residents preview reads it from the units held here. */
export interface PreviewTenancy {
  tenancyId: string;
  unitId: string;
  unitLabel: string;
  streetId: string;
  landlordName: string | null;
  tenantName: string;
  people: number;
  staffCount: number;
  inviteState: InviteState;
  since: string | null;
  rentStatus: RentStatus | null;
  overdueDays: number;
  paidUntil: string | null;
  activePasses: number;
  household: HouseholdMember[];
  staff: HouseholdStaff[];
  /** Service charge and levies; empty for a role without the Money area. */
  estateBills: UnitEstateBill[];
  suspension: AccessSuspension | null;
}

/** Every unit held here that has a tenant, joined or still invited. */
export function previewTenancies(): PreviewTenancy[] {
  return previewUnits.flatMap((unitRecord) => {
    const { tenant } = unitRecord;
    if (!tenant || tenant.inviteState === "CANCELLED") {
      return [];
    }
    return [
      {
        tenancyId: tenant.tenancyId,
        unitId: unitRecord.unit.id,
        unitLabel: unitRecord.unit.label,
        streetId: unitRecord.unit.streetId,
        landlordName: findLandlord(unitRecord.landlordId)?.name ?? null,
        tenantName: tenant.name,
        people: tenant.people,
        staffCount: tenant.staff,
        inviteState: tenant.inviteState,
        since: tenant.since,
        rentStatus: unitRecord.rentStatus,
        overdueDays: unitRecord.overdueDays,
        paidUntil: unitRecord.paidUntil,
        activePasses: unitRecord.activePasses,
        household: unitRecord.household,
        staff: unitRecord.staff,
        estateBills: previewRoleSeesMoney()
          ? [...serviceChargeBillsOf(unitRecord), ...unitRecord.levies]
          : [],
        suspension: unitRecord.suspension ?? null,
      },
    ];
  });
}

/** Pauses or resumes a unit's gate access, so the unit page shows it too. */
export function setPreviewUnitSuspension(
  unitId: string,
  suspension: AccessSuspension | null,
) {
  previewUnits = previewUnits.map((unitRecord) =>
    unitRecord.unit.id === unitId ? { ...unitRecord, suspension } : unitRecord,
  );
}
