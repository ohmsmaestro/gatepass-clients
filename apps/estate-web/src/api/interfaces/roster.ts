import type { Schema } from "@gatepass/api-client";

/** `GET /estate/roster?weekStart=`: the grid of 178 · Shift roster. */
export type Roster = Schema<"EstateRoster">;
export type RosterGateRows = Roster["gates"][number];
export type RosterGap = Schema<"EstateRosterGap">;
export type RosterHours = Schema<"EstateRosterHours">;
export type ShiftState = Schema<"EstateShiftState">;
export type RosterTone = Schema<"EstateTone">;

/**
 * One cell of the grid. `version` is what `PATCH /estate/shifts/{id}`
 * needs as `If-Match`; it is on every slot that has a shift row.
 */
export type RosterSlot = Schema<"EstateRosterSlot">;

/** The week the grid shows and the gate its rows are filtered to. */
export interface RosterQuery {
  /** Monday of the week, `YYYY-MM-DD`. */
  weekStart: string;
}

export interface RosterMonthQuery {
  /** The month, `YYYY-MM`. */
  month: string;
}

/** `GET /estate/roster/candidates`: "Who’s free" of 179 · assign shift. */
export type RosterCandidate = Schema<"EstateRosterCandidate"> & {
  /**
   * "would be 14 hours in a row": the length of the chain the slot would
   * make. Drawn on the artboard but not in the contract yet; without it
   * the line names no number.
   */
  consecutiveHours?: number;
};

export interface RosterCandidateQuery {
  gateId: string;
  startsAt: string;
  endsAt: string;
}

/**
 * `GET` · `PUT /estate/shift-templates`: the shift patterns of every gate
 * ("Day" 7 am – 7 pm). `PUT` replaces the whole list; a pattern without
 * an `id` is new.
 */
export type ShiftTemplate = Schema<"EstateShiftTemplate">;

/** The gate editor asks for the patterns only while it is open. */
export interface ShiftTemplatesQuery {
  isEditorOpen: boolean;
}

/** `POST /estate/shifts`, `PATCH` and `DELETE /estate/shifts/{id}`. */
export type Shift = Schema<"EstateShift">;
export type ShiftWarning = Schema<"EstateShiftWarning">;
export type ShiftCreateRequest = Schema<"EstateShiftCreateRequest">;
export type ShiftUpdateRequest = Schema<"EstateShiftUpdateRequest">;
export type ShiftRepeat = ShiftCreateRequest["repeat"];

export interface ShiftUpdate extends ShiftUpdateRequest {
  /** Path parameter; not part of the request body. */
  shiftId: string;
  /** The slot's `version`, sent as `If-Match`. */
  version: number;
}

/** `POST /estate/roster/copy-last-week` and `POST /estate/roster/publish`. */
export type RosterWeekRequest = Schema<"EstateRosterWeekRequest">;
export type RosterCopyResponse = Schema<"EstateRosterCopyResponse">;
/** An assignment of the week before that was not copied, with its reason. */
export type RosterCopySkippedShift = Schema<"EstateRosterCopySkippedShift">;
export type RosterChange = Schema<"EstateRosterChange">;
export type RosterPublishResponse = Schema<"EstateRosterPublishResponse">;
/** `GET /estate/roster/publications/{id}`: "View changes". */
export type RosterPublication = Schema<"EstateRosterPublication">;
