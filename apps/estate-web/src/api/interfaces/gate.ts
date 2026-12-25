import type { Schema } from "@gatepass/api-client";

/** `GET /estate/gate-activity`: 164 · Gate activity. */
export type GateActivityResponse = Schema<"EstateGateActivityResponse">;
export type GateActivityRow = Schema<"EstateGateActivityRow">;
export type GateActivityStatusKind = Schema<"EstateGateActivityStatusKind">;
export type GateActivityKpis = GateActivityResponse["kpis"];
export type GateActivityTabCounts = GateActivityResponse["tabCounts"];
export type VisitCategory = Schema<"EstateVisitCategory">;

/** The tabs of the gate log; `ALL` is the unfiltered one. */
export type GateActivityTab =
  "ALL" | "INSIDE" | "WALK_INS" | "DELIVERIES" | "TURNED_AWAY";

/** What the gate log is asked for; an empty text means "not filtered". */
export interface GateActivityQuery {
  tab: GateActivityTab;
  gateId: string;
  unitId: string;
  guardId: string;
  /** One estate day, `YYYY-MM-DD`; empty when a range is asked for. */
  date: string;
  /** First and last day of a range, `YYYY-MM-DD`; empty with `date`. */
  from: string;
  to: string;
  search: string;
  page: number;
}

/** `GET /estate/visits/{id}`: 165 · Gate activity — visit detail. */
export type VisitDetail = Schema<"EstateVisitDetail">;
export type VisitTimelineItem = Schema<"EstateVisitTimelineItem">;
export type VisitPass = Schema<"EstateVisitPass">;

/** The platform's colour word for a dot or a timeline entry. */
export type EstateTone = Schema<"EstateTone">;
/** A place in the console the platform points at: a route and its values. */
export type EstateTarget = Schema<"EstateTarget">;
