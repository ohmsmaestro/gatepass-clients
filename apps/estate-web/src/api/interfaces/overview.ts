import type { Schema } from "@gatepass/api-client";

/** `GET /estate/setup-checklist`: 159 · Let's set up Palm Estate. */
export type SetupChecklist = Schema<"EstateSetupChecklist">;
export type SetupStep = Schema<"EstateSetupStep">;

/** The unit count of the sidebar estate card, read from the `UNITS` step. */
export interface EstateUnitCount {
  unitCount: number;
}

/** `GET /estate/nav-counts`: sidebar badges and the bell count. */
export type NavigationCounts = Schema<"EstateNavCounts">;

/** `GET /estate/overview`: 160 · Overview dashboard. */
export type Overview = Schema<"EstateOverview">;
export type OverviewRange = "TODAY" | "D7" | "D30";
export type OverviewSeriesPoint = Schema<"EstateOverviewSeriesPoint">;
export type OverviewTypeSplit = Schema<"EstateOverviewTypeSplit">;
export type OverviewAttention = Schema<"EstateOverviewAttention">;
export type OverviewLiveActivity = Schema<"EstateOverviewLiveActivity">;
export type OverviewGate = Schema<"EstateOverviewGate">;
export type OverviewCollection = Schema<"EstateOverviewCollection">;
export type ActiveEmergencyAlert = Schema<"EstateActiveEmergency">;
