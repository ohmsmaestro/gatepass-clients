/**
 * Approval (WalkInRequest), HostRequestSheet, VisitLog (27, 28).
 *
 * The feature's route registrations, for the navigator and the app shell.
 * Hooks, services and models for other features are in `shared.ts`; nothing
 * imports from the folders below.
 */
import { Approval } from "./screens/Approval";
import { VisitLog } from "./screens/VisitLog";

/** Route name → screen, for the routes this feature has built. */
export const gateScreens = {
  WalkInRequest: Approval,
  VisitLog,
} as const;
