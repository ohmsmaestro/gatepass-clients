import type { Schema } from "@gatepass/api-client";

/** `GET /estate/setup-checklist`: 159 · Let's set up Palm Estate. */
export type SetupChecklist = Schema<"EstateSetupChecklist">;
export type SetupStep = Schema<"EstateSetupStep">;

/** `GET /estate/nav-counts`: sidebar badges and the bell count. */
export type NavigationCounts = Schema<"EstateNavCounts">;
