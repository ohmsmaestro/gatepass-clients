/**
 * Design preview of Levies & payments: the bills, payments and lines drawn
 * on 192 · Levies & payments and 193 · Q1 2027 — levy detail, kept in
 * memory so a levy billed on 194 shows in the list and opens, and a
 * changed due date stays changed. The refusals follow the contract
 * (`LEVY_DUE_DATE_PAST`, `LEVY_NO_UNITS`, `LEVY_COMPLETE`,
 * `CONFLICT_STALE_VERSION`).
 *
 * Nothing here holds a rent amount or a landlord's payout detail: the
 * estate never receives one.
 */
import {
  addDaysToDayKey,
  daysBetweenDayKeys,
  todayDayKey,
} from "@gatepass/core";
import type { ApiError } from "./client/request";
import type {
  Levy,
  LevyCreateRequest,
  LevyCreateResponse,
  LevyDetail,
  LevyDueDateUpdate,
  LevyLine,
  LevyLineListResponse,
  LevyLineQuery,
  LevyListQuery,
  LevyListResponse,
  LevyPreviewRequest,
  LevyPreviewResponse,
  LevyRow,
  LevyScopeFilter,
  LevySummary,
  PayChannel,
  PaymentRow,
  Settlement,
  SettlementListResponse,
} from "./interfaces/levies";
import type { PreviewResult } from "./people-preview";
import { findPreviewStreet, previewStreetNamed } from "./reference";

const LAGOS_OFFSET = "+01:00";
/** Rows of a page on 193 ("Showing 1–6 of 86 units"). */
const PREVIEW_LINES_PER_PAGE = 6;
const PREVIEW_PAGE_SIZE = 25;

/* The artboards' estate: 86 units, 78 with a tenant, 8 billed to landlords. */
const ARTBOARD_UNIT_COUNT = 86;
const ARTBOARD_TENANT_LINES = 78;
const UNITS_PER_BLOCK = 8;
const ESTATE_ACCOUNT_TEXT = "Palm Estate RA · Zenith ••• 2210";
const REMINDER_INTERVAL_DAYS = 7;

/** The ids 160 · Overview links its "Collections" rows to. */
function previewId(groupCode: string, recordNumber: number): string {
  return `00000000-0000-4000-8000-0000${groupCode}${String(recordNumber).padStart(6, "0")}`;
}

function refusal(
  status: number,
  code: string,
  message: string,
): { error: ApiError } {
  return { error: { status, code, message } };
}

/* ------------------------------------------------------------------ */
/* Bills                                                               */
/* ------------------------------------------------------------------ */

function previewLevy(
  levyNumber: number,
  levyFields: Pick<
    Levy,
    "name" | "kind" | "amountPerUnitKobo" | "billedOn" | "dueOn" | "unitsPaid"
  > &
    Partial<Pick<Levy, "scope" | "scopeFilter" | "scopeLabel" | "unitsBilled">>,
): Levy {
  const unitsBilled = levyFields.unitsBilled ?? ARTBOARD_UNIT_COUNT;
  const landlordLines =
    unitsBilled === ARTBOARD_UNIT_COUNT
      ? ARTBOARD_UNIT_COUNT - ARTBOARD_TENANT_LINES
      : 0;
  return {
    id: previewId("1e", levyNumber),
    name: levyFields.name,
    kind: levyFields.kind,
    amountPerUnitKobo: levyFields.amountPerUnitKobo,
    billedOn: levyFields.billedOn,
    dueOn: levyFields.dueOn,
    scope: levyFields.scope ?? "ALL_UNITS",
    scopeFilter: levyFields.scopeFilter ?? null,
    scopeLabel: levyFields.scopeLabel ?? `All ${ARTBOARD_UNIT_COUNT} units`,
    unitsBilled,
    tenantLines: unitsBilled - landlordLines,
    landlordLines,
    totalKobo: unitsBilled * levyFields.amountPerUnitKobo,
    collectedKobo: levyFields.unitsPaid * levyFields.amountPerUnitKobo,
    unitsPaid: levyFields.unitsPaid,
    status: levyFields.unitsPaid >= unitsBilled ? "COMPLETE" : "COLLECTING",
    version: 1,
  };
}

/**
 * Complete bills the artboard counts ("Complete 14") but does not draw:
 * sample monthly levies of the months before.
 */
const EARLIER_COMPLETE_BILLS: [string, number, string][] = [
  ["Waste levy · November", 450_000, "2026-11-30"],
  ["Water · November", 600_000, "2026-11-30"],
  ["Service charge · Q4 2026", 7_500_000, "2026-10-01"],
  ["Waste levy · October", 450_000, "2026-10-31"],
  ["Water · October", 600_000, "2026-10-31"],
  ["Generator diesel · Oct", 1_200_000, "2026-10-31"],
  ["Waste levy · September", 450_000, "2026-09-30"],
  ["Water · September", 600_000, "2026-09-30"],
  ["Service charge · Q3 2026", 7_500_000, "2026-07-01"],
  ["Waste levy · August", 450_000, "2026-08-31"],
  ["Water · August", 600_000, "2026-08-31"],
  ["Road repair levy", 2_500_000, "2026-08-15"],
];

/** The four rows of 192, then the complete bills it only counts. */
let previewLevies: Levy[] = [
  previewLevy(1, {
    name: "Service charge · Q1 2027",
    kind: "SERVICE_CHARGE",
    amountPerUnitKobo: 7_500_000,
    billedOn: "2026-12-01",
    dueOn: "2027-01-01",
    unitsPaid: 67,
  }),
  previewLevy(2, {
    name: "Waste levy · December",
    kind: "LEVY",
    amountPerUnitKobo: 450_000,
    billedOn: "2026-12-01",
    dueOn: "2026-12-31",
    unitsPaid: 80,
  }),
  previewLevy(3, {
    name: "Water · December",
    kind: "LEVY",
    amountPerUnitKobo: 600_000,
    billedOn: "2026-12-01",
    dueOn: "2026-12-31",
    scope: "CHOSEN_UNITS",
    scopeFilter: {
      streetIds: [],
      blockIds: [],
      unitIds: [],
      tags: ["Borehole"],
    },
    scopeLabel: "78 borehole units",
    unitsBilled: 78,
    unitsPaid: 78,
  }),
  previewLevy(4, {
    name: "Generator diesel · Nov",
    kind: "LEVY",
    amountPerUnitKobo: 1_200_000,
    billedOn: "2026-11-01",
    dueOn: "2026-11-30",
    unitsPaid: 86,
  }),
  ...EARLIER_COMPLETE_BILLS.map(([name, amountPerUnitKobo, dueOn], billIndex) =>
    previewLevy(billIndex + 5, {
      name,
      kind: name.startsWith("Service charge") ? "SERVICE_CHARGE" : "LEVY",
      amountPerUnitKobo,
      billedOn: addDaysToDayKey(dueOn, -30),
      dueOn,
      unitsPaid: 86,
    }),
  ),
];

let nextLevyNumber = 100;

function levyRowOf(levy: Levy): LevyRow {
  return {
    id: levy.id,
    name: levy.name,
    scopeLabel: levy.scopeLabel,
    perUnitKobo: levy.amountPerUnitKobo,
    unitsPaid: levy.unitsPaid,
    unitsBilled: levy.unitsBilled,
    collectedKobo: levy.collectedKobo,
    dueOn: levy.dueOn,
    status: levy.status,
  };
}

export function previewLevyList(
  levyListQuery: LevyListQuery,
): LevyListResponse {
  const wantedStatus =
    levyListQuery.status === "ACTIVE" ? "COLLECTING" : "COMPLETE";
  const matchingLevies = previewLevies.filter(
    (levy) => levy.status === wantedStatus,
  );
  const firstRow = (levyListQuery.page - 1) * PREVIEW_PAGE_SIZE;
  return {
    page: levyListQuery.page,
    size: PREVIEW_PAGE_SIZE,
    total: matchingLevies.length,
    items: matchingLevies
      .slice(firstRow, firstRow + PREVIEW_PAGE_SIZE)
      .map(levyRowOf),
    counts: {
      active: previewLevies.filter((levy) => levy.status === "COLLECTING")
        .length,
      complete: previewLevies.filter((levy) => levy.status === "COMPLETE")
        .length,
    },
    // The sample estate has no unit tags.
    scopeOptions: { unitTotal: ARTBOARD_UNIT_COUNT, tags: [] },
  };
}

/* ------------------------------------------------------------------ */
/* Summary and payments                                                */
/* ------------------------------------------------------------------ */

function todayAt(clockTime: string): string {
  return `${todayDayKey()}T${clockTime}:00${LAGOS_OFFSET}`;
}

function previewPayment(
  paymentNumber: number,
  paymentFields: Pick<
    PaymentRow,
    "paidAt" | "unitLabel" | "levyName" | "amountKobo" | "channel"
  > & { payerName: string; levyNumber: number; reference: string },
): PaymentRow {
  const paidOn = paymentFields.paidAt.slice(0, 10);
  const isPaidToday = paidOn === todayDayKey();
  return {
    paymentId: previewId("9a", paymentNumber),
    reference: paymentFields.reference,
    paidAt: paymentFields.paidAt,
    unitLabel: paymentFields.unitLabel,
    payer: { name: paymentFields.payerName, role: "TENANT" },
    levyId: previewId("1e", paymentFields.levyNumber),
    levyName: paymentFields.levyName,
    amountKobo: paymentFields.amountKobo,
    channel: paymentFields.channel,
    status: "SUCCESSFUL",
    // The estate account is paid the next business day.
    settlement: isPaidToday
      ? { status: "PENDING", on: addDaysToDayKey(paidOn, 1) }
      : { status: "PAID_OUT", on: addDaysToDayKey(paidOn, 1) },
  };
}

/** "Latest payments" of 192, newest first. */
function latestPayments(): PaymentRow[] {
  return [
    previewPayment(1, {
      paidAt: todayAt("13:30"),
      unitLabel: "House 22",
      payerName: "Chioma Nnaji",
      levyNumber: 1,
      levyName: "Service charge",
      amountKobo: 7_500_000,
      channel: "TRANSFER",
      reference: "GP-LVY-8K2MQD",
    }),
    previewPayment(2, {
      paidAt: `2026-12-16T10:05:00${LAGOS_OFFSET}`,
      unitLabel: "House 12",
      payerName: "Adaeze Obi",
      levyNumber: 1,
      levyName: "Service charge",
      amountKobo: 7_500_000,
      channel: "TRANSFER",
      reference: "GP-LVY-3T9XKD",
    }),
    previewPayment(3, {
      paidAt: `2026-12-15T17:42:00${LAGOS_OFFSET}`,
      unitLabel: "House 21",
      payerName: "Tunde Adewale",
      levyNumber: 2,
      levyName: "Waste levy",
      amountKobo: 450_000,
      channel: "USSD",
      reference: "GP-LVY-5H7RWA",
    }),
    previewPayment(4, {
      paidAt: `2026-12-12T08:20:00${LAGOS_OFFSET}`,
      unitLabel: "House 7",
      payerName: "Bola Ahmed",
      levyNumber: 3,
      levyName: "Water",
      amountKobo: 600_000,
      channel: "TRANSFER",
      reference: "GP-LVY-9C4PZE",
    }),
  ];
}

const ARTBOARD_COLLECTED_THIS_QUARTER_KOBO = 562_000_000;
const ARTBOARD_SETTLED_THIS_YEAR_KOBO = 984_000_000;
const ARTBOARD_NEXT_SETTLEMENT_KOBO = 41_250_000;

export function previewLevySummary(): LevySummary {
  const serviceCharge = previewLevies[0];
  const owingUnits = serviceCharge
    ? serviceCharge.unitsBilled - serviceCharge.unitsPaid
    : 0;
  return {
    collectedThisQuarterKobo: ARTBOARD_COLLECTED_THIS_QUARTER_KOBO,
    // The artboard counts the quarter's service charge only (PRD OQ-44).
    outstandingKobo: serviceCharge
      ? serviceCharge.totalKobo - serviceCharge.collectedKobo
      : 0,
    outstandingUnits: owingUnits,
    estateAccount: {
      name: "Palm Estate RA",
      bank: "Zenith",
      last4: "2210",
      settledYtdKobo: ARTBOARD_SETTLED_THIS_YEAR_KOBO,
    },
    nextSettlement: {
      on: addDaysToDayKey(todayDayKey(), 1),
      amountKobo: ARTBOARD_NEXT_SETTLEMENT_KOBO,
    },
    latestPayments: latestPayments(),
  };
}

/* ------------------------------------------------------------------ */
/* Lines of a bill                                                     */
/* ------------------------------------------------------------------ */

/** A line with the street it is filtered by, which the contract leaves out. */
interface PreviewLine extends LevyLine {
  streetId: string;
}

const PALM_AVENUE_ID = previewStreetNamed("Palm Avenue").id;
const OAK_CLOSE_ID = previewStreetNamed("Oak Close").id;
const FILLER_STREET_NAMES = [
  "Palm Avenue",
  "Oak Close",
  "Cedar Road",
  "Coconut Close",
  "Hibiscus Way",
  "Mango Drive",
];

/** Sample payers of the lines no artboard draws. */
const FILLER_PAYER_NAMES = [
  "Ngozi Eze",
  "Segun Balogun",
  "Amaka Okoro",
  "Ibrahim Sule",
  "Folake Adeniyi",
  "Chidi Nwosu",
  "Zainab Lawal",
  "Kelechi Uche",
  "Bisi Akande",
  "Emeka Obi",
  "Halima Yusuf",
  "Dapo Ogunleye",
];

const TENANT_ROLE_LABEL = "Tenant";
const VACANT_ROLE_LABEL = "Vacant · landlord pays";

function owingLine(
  lineKey: string,
  unitLabel: string,
  payerName: string,
  streetId: string,
  amountKobo: number,
  reminder: LevyLine["reminder"],
  isVacant = false,
): PreviewLine {
  return {
    id: lineKey,
    unitLabel,
    billedTo: {
      name: payerName,
      role: isVacant ? "OWNER_UNASSIGNED" : "TENANT",
      roleLabel: isVacant ? VACANT_ROLE_LABEL : TENANT_ROLE_LABEL,
    },
    amountKobo,
    status: "OWES",
    reminder,
    paid: null,
    streetId,
  };
}

function paidLine(
  lineKey: string,
  unitLabel: string,
  payerName: string,
  streetId: string,
  amountKobo: number,
  channel: PayChannel,
  paidOn: string,
): PreviewLine {
  return {
    id: lineKey,
    unitLabel,
    billedTo: { name: payerName, role: "TENANT", roleLabel: TENANT_ROLE_LABEL },
    amountKobo,
    status: "PAID",
    reminder: null,
    paid: { channel, on: paidOn },
    streetId,
  };
}

/** The six rows of 193, in the artboard's order. */
function artboardLines(levy: Levy): PreviewLine[] {
  const amountKobo = levy.amountPerUnitKobo;
  const lineKey = (lineNumber: number) => `${levy.id}-line-${lineNumber}`;
  return [
    owingLine(lineKey(1), "House 7", "Tunde Ojo", PALM_AVENUE_ID, amountKobo, {
      no: 2,
      on: "2026-12-24",
    }),
    owingLine(
      lineKey(2),
      "House 31",
      "House 31 owner",
      OAK_CLOSE_ID,
      amountKobo,
      { no: 2, on: "2026-12-24" },
      true,
    ),
    owingLine(
      lineKey(3),
      "Flat 5, Block A",
      "Yemi Alade",
      OAK_CLOSE_ID,
      amountKobo,
      { no: 1, on: "2026-12-17" },
    ),
    paidLine(
      lineKey(4),
      "House 22",
      "Chioma Nnaji",
      PALM_AVENUE_ID,
      amountKobo,
      "TRANSFER",
      todayDayKey(),
    ),
    paidLine(
      lineKey(5),
      "House 12",
      "Adaeze Obi",
      PALM_AVENUE_ID,
      amountKobo,
      "TRANSFER",
      "2026-12-16",
    ),
    paidLine(
      lineKey(6),
      "House 21",
      "Tunde Adewale",
      PALM_AVENUE_ID,
      amountKobo,
      "USSD",
      "2026-12-15",
    ),
  ];
}

const ARTBOARD_LINE_LABELS = [
  "House 7",
  "House 31",
  "House 22",
  "House 12",
  "House 21",
];

/** Sample lines up to the bill's counts: those that owe, then those that paid. */
function fillerLines(
  levy: Levy,
  owingCount: number,
  paidCount: number,
): PreviewLine[] {
  const lines: PreviewLine[] = [];
  let houseNumber = 0;
  const reminderOn =
    daysBetweenDayKeys(todayDayKey(), levy.dueOn) >= 0
      ? addDaysToDayKey(levy.dueOn, -REMINDER_INTERVAL_DAYS)
      : levy.dueOn;
  while (lines.length < owingCount + paidCount) {
    houseNumber += 1;
    const unitLabel = `House ${houseNumber}`;
    if (ARTBOARD_LINE_LABELS.includes(unitLabel)) {
      continue;
    }
    const lineNumber = lines.length;
    const streetId = previewStreetNamed(
      FILLER_STREET_NAMES[lineNumber % FILLER_STREET_NAMES.length] ??
        "Palm Avenue",
    ).id;
    const payerName =
      FILLER_PAYER_NAMES[lineNumber % FILLER_PAYER_NAMES.length] ?? "Tenant";
    const lineKey = `${levy.id}-line-${lineNumber + 10}`;
    lines.push(
      lineNumber < owingCount
        ? owingLine(
            lineKey,
            unitLabel,
            payerName,
            streetId,
            levy.amountPerUnitKobo,
            daysBetweenDayKeys(reminderOn, todayDayKey()) >= 0
              ? { no: 1, on: reminderOn }
              : null,
          )
        : paidLine(
            lineKey,
            unitLabel,
            payerName,
            streetId,
            levy.amountPerUnitKobo,
            lineNumber % 3 === 0 ? "USSD" : "TRANSFER",
            addDaysToDayKey(levy.billedOn, 2 + (lineNumber % 12)),
          ),
    );
  }
  return lines;
}

/** The line as the contract sends it: without the street it is filtered by. */
function contractLineOf(previewLine: PreviewLine): LevyLine {
  return {
    id: previewLine.id,
    unitLabel: previewLine.unitLabel,
    billedTo: previewLine.billedTo,
    amountKobo: previewLine.amountKobo,
    status: previewLine.status,
    reminder: previewLine.reminder,
    paid: previewLine.paid,
  };
}

const SERVICE_CHARGE_LEVY_ID = previewId("1e", 1);
const ARTBOARD_OWING_LINES = 3;
const ARTBOARD_PAID_LINES = 3;

function linesOf(levy: Levy): PreviewLine[] {
  const owingCount = levy.unitsBilled - levy.unitsPaid;
  if (
    levy.id === SERVICE_CHARGE_LEVY_ID &&
    owingCount >= ARTBOARD_OWING_LINES &&
    levy.unitsPaid >= ARTBOARD_PAID_LINES
  ) {
    return [
      ...artboardLines(levy),
      ...fillerLines(
        levy,
        owingCount - ARTBOARD_OWING_LINES,
        levy.unitsPaid - ARTBOARD_PAID_LINES,
      ),
    ];
  }
  return fillerLines(levy, owingCount, levy.unitsPaid);
}

function findLevy(levyId: string): Levy | undefined {
  return previewLevies.find((levy) => levy.id === levyId);
}

const LEVY_NOT_FOUND = refusal(404, "NOT_FOUND", "This bill does not exist.");

/** The day the platform sends the next reminder: due − 7, due, then weekly. */
function nextReminderOn(levy: Levy): string | null {
  if (levy.status !== "COLLECTING") {
    return null;
  }
  const today = todayDayKey();
  let reminderOn = addDaysToDayKey(levy.dueOn, -REMINDER_INTERVAL_DAYS);
  while (daysBetweenDayKeys(today, reminderOn) < 0) {
    reminderOn = addDaysToDayKey(reminderOn, REMINDER_INTERVAL_DAYS);
  }
  return reminderOn;
}

function levyDetailOf(levy: Levy): LevyDetail {
  return {
    levy,
    stats: {
      collectedKobo: levy.collectedKobo,
      outstandingKobo: levy.totalKobo - levy.collectedKobo,
      daysLeft: daysBetweenDayKeys(todayDayKey(), levy.dueOn),
      nextReminderOn: nextReminderOn(levy),
    },
    lineCounts: {
      all: levy.unitsBilled,
      owes: levy.unitsBilled - levy.unitsPaid,
      paid: levy.unitsPaid,
    },
  };
}

export function previewLevyDetail(levyId: string): PreviewResult<LevyDetail> {
  const levy = findLevy(levyId);
  return levy ? { data: levyDetailOf(levy) } : LEVY_NOT_FOUND;
}

export function previewLevyLines(
  levyLineQuery: LevyLineQuery,
): PreviewResult<LevyLineListResponse> {
  const levy = findLevy(levyLineQuery.levyId);
  if (!levy) {
    return LEVY_NOT_FOUND;
  }
  const searchText = levyLineQuery.search.trim().toLowerCase();
  const matchingLines = linesOf(levy).filter(
    (line) =>
      (levyLineQuery.tab === "ALL" || line.status === levyLineQuery.tab) &&
      (levyLineQuery.streetId === "" ||
        line.streetId === levyLineQuery.streetId) &&
      (searchText === "" ||
        line.unitLabel.toLowerCase().includes(searchText) ||
        line.billedTo.name.toLowerCase().includes(searchText)),
  );
  const firstRow = (levyLineQuery.page - 1) * PREVIEW_LINES_PER_PAGE;
  return {
    data: {
      page: levyLineQuery.page,
      size: PREVIEW_LINES_PER_PAGE,
      total: matchingLines.length,
      items: matchingLines
        .slice(firstRow, firstRow + PREVIEW_LINES_PER_PAGE)
        .map(contractLineOf),
      counts: {
        all: levy.unitsBilled,
        owes: levy.unitsBilled - levy.unitsPaid,
        paid: levy.unitsPaid,
      },
    },
  };
}

/* ------------------------------------------------------------------ */
/* Billing a levy                                                      */
/* ------------------------------------------------------------------ */

/** Units a scope covers: every unit, or the chosen streets and blocks. */
function unitsCoveredBy(
  scope: LevyPreviewRequest["scope"],
  scopeFilter: LevyScopeFilter | null | undefined,
): number {
  if (scope === "ALL_UNITS") {
    return ARTBOARD_UNIT_COUNT;
  }
  const streetUnits = (scopeFilter?.streetIds ?? []).reduce(
    (unitCount, streetId) =>
      unitCount + (findPreviewStreet(streetId)?.units ?? 0),
    0,
  );
  const blockUnits = (scopeFilter?.blockIds ?? []).length * UNITS_PER_BLOCK;
  return Math.min(
    ARTBOARD_UNIT_COUNT,
    streetUnits + blockUnits + (scopeFilter?.unitIds ?? []).length,
  );
}

function tenantLinesOf(unitsBilled: number): number {
  return Math.round(
    (unitsBilled * ARTBOARD_TENANT_LINES) / ARTBOARD_UNIT_COUNT,
  );
}

/** Due − 7 days (when still ahead), the due date, then a week after. */
function reminderDatesFor(dueOn: string): string[] {
  const weekBefore = addDaysToDayKey(dueOn, -REMINDER_INTERVAL_DAYS);
  return [
    ...(daysBetweenDayKeys(todayDayKey(), weekBefore) >= 0 ? [weekBefore] : []),
    dueOn,
    addDaysToDayKey(dueOn, REMINDER_INTERVAL_DAYS),
  ];
}

export function previewLevyPreview(
  previewRequest: LevyPreviewRequest,
): LevyPreviewResponse {
  const unitsBilled = unitsCoveredBy(
    previewRequest.scope,
    previewRequest.scopeFilter,
  );
  const tenantLines = tenantLinesOf(unitsBilled);
  return {
    unitsBilled,
    tenantLines,
    landlordLines: unitsBilled - tenantLines,
    totalKobo: unitsBilled * previewRequest.amountPerUnitKobo,
    paidInto: ESTATE_ACCOUNT_TEXT,
    // Without a due date there is nothing to work the reminders out from.
    reminderDates: previewRequest.dueOn
      ? reminderDatesFor(previewRequest.dueOn)
      : [],
    unassignedLines: 0,
  };
}

function scopeLabelOf(
  createRequest: LevyCreateRequest,
  unitsBilled: number,
): string {
  if (createRequest.scope === "ALL_UNITS") {
    return `All ${unitsBilled} units`;
  }
  const streetNames = (createRequest.scopeFilter?.streetIds ?? []).flatMap(
    (streetId) => findPreviewStreet(streetId)?.name ?? [],
  );
  const blockCount = (createRequest.scopeFilter?.blockIds ?? []).length;
  const onlyStreet = streetNames[0];
  return blockCount === 0 && streetNames.length === 1 && onlyStreet
    ? `${unitsBilled} units on ${onlyStreet}`
    : `${unitsBilled} chosen units`;
}

export function previewCreateLevy(
  createRequest: LevyCreateRequest,
): PreviewResult<LevyCreateResponse> {
  if (daysBetweenDayKeys(todayDayKey(), createRequest.dueOn) < 0) {
    return refusal(
      422,
      "LEVY_DUE_DATE_PAST",
      "The due date must be today or later.",
    );
  }
  const unitsBilled = unitsCoveredBy(
    createRequest.scope,
    createRequest.scopeFilter,
  );
  if (unitsBilled === 0) {
    return refusal(422, "LEVY_NO_UNITS", "The levy covers no units.");
  }
  const tenantLines = tenantLinesOf(unitsBilled);
  nextLevyNumber += 1;
  const levy: Levy = {
    id: previewId("1e", nextLevyNumber),
    name: createRequest.name,
    kind: /service charge/i.test(createRequest.name)
      ? "SERVICE_CHARGE"
      : "LEVY",
    amountPerUnitKobo: createRequest.amountPerUnitKobo,
    billedOn: todayDayKey(),
    dueOn: createRequest.dueOn,
    scope: createRequest.scope,
    scopeFilter: createRequest.scopeFilter ?? null,
    scopeLabel: scopeLabelOf(createRequest, unitsBilled),
    unitsBilled,
    tenantLines,
    landlordLines: unitsBilled - tenantLines,
    totalKobo: unitsBilled * createRequest.amountPerUnitKobo,
    collectedKobo: 0,
    unitsPaid: 0,
    status: "COLLECTING",
    version: 1,
  };
  previewLevies = [levy, ...previewLevies];
  return {
    data: { ...levy, reminderDates: reminderDatesFor(levy.dueOn) },
  };
}

export function previewUpdateLevyDueDate({
  levyId,
  version,
  dueOn,
}: LevyDueDateUpdate): PreviewResult<Levy> {
  const levy = findLevy(levyId);
  if (!levy) {
    return LEVY_NOT_FOUND;
  }
  if (levy.status !== "COLLECTING") {
    return refusal(409, "LEVY_COMPLETE", "This bill is complete.");
  }
  if (levy.version !== version) {
    return refusal(
      409,
      "CONFLICT_STALE_VERSION",
      "Someone else changed this bill.",
    );
  }
  if (daysBetweenDayKeys(todayDayKey(), dueOn) < 0) {
    return refusal(
      422,
      "LEVY_DUE_DATE_PAST",
      "The due date must be today or later.",
    );
  }
  const changedLevy: Levy = { ...levy, dueOn, version: levy.version + 1 };
  previewLevies = previewLevies.map((heldLevy) =>
    heldLevy.id === levyId ? changedLevy : heldLevy,
  );
  return { data: changedLevy };
}

/* ------------------------------------------------------------------ */
/* Settlements to the estate account                                   */
/* ------------------------------------------------------------------ */

const ESTATE_ACCOUNT = { bank: "Zenith", last4: "2210" };

function previewSettlement(
  settlementNumber: number,
  scheduledFor: string,
  amountKobo: number,
  itemCount: number,
  reference: string,
): Settlement {
  const isPaid = daysBetweenDayKeys(scheduledFor, todayDayKey()) >= 0;
  return {
    id: previewId("5e", settlementNumber),
    reference,
    amountKobo,
    itemCount,
    scheduledFor,
    status: isPaid ? "PAID_OUT" : "PENDING",
    paidAt: isPaid ? `${scheduledFor}T08:05:00${LAGOS_OFFSET}` : null,
    account: ESTATE_ACCOUNT,
    failureReason: null,
  };
}

/** Sample settlements of a month: the next one, then those already paid. */
export function previewSettlements(month: string): SettlementListResponse {
  const today = todayDayKey();
  const isThisMonth = month === today.slice(0, 7);
  const tomorrow = addDaysToDayKey(today, 1);
  const dayOfMonth = (day: number) =>
    `${month}-${String(day).padStart(2, "0")}`;
  const settlements = [
    ...(isThisMonth || month === tomorrow.slice(0, 7)
      ? [
          previewSettlement(
            1,
            tomorrow,
            ARTBOARD_NEXT_SETTLEMENT_KOBO,
            6,
            "GP-SET-4N8VQA",
          ),
        ]
      : []),
    previewSettlement(2, dayOfMonth(17), 157_500_000, 21, "GP-SET-7M2QPA"),
    previewSettlement(3, dayOfMonth(16), 82_950_000, 14, "GP-SET-2B6LTC"),
    previewSettlement(4, dayOfMonth(13), 60_600_000, 12, "GP-SET-9X1DHE"),
    previewSettlement(5, dayOfMonth(4), 236_250_000, 33, "GP-SET-5R3KWF"),
  ].filter(
    (settlement) =>
      settlement.scheduledFor.startsWith(month) &&
      daysBetweenDayKeys(settlement.scheduledFor, tomorrow) >= 0,
  );
  return {
    page: 1,
    size: PREVIEW_PAGE_SIZE,
    total: settlements.length,
    items: settlements,
  };
}
