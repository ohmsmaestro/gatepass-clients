/**
 * Passes, PassesEmpty, NewPass, WhenSheet, PassShare, PassDetail,
 * PassRevoked (17–23), the device pass key and the offline signer, queue
 * and sync. StaffPass, EventPass, EventGuestList,
 * EventLive (24–26) and HostRequestSheet (27).
 *
 * The feature's route registrations, for the navigator and the app shell.
 * Hooks, services and models for other features are in `shared.ts`; nothing
 * imports from the folders below.
 */
import { EventGuestList } from "./screens/EventGuestList";
import { EventLive } from "./screens/EventLive";
import { EventPass } from "./screens/EventPass";
import { HostRequestSheet } from "./screens/HostRequestSheet";
import { NewPass } from "./screens/NewPass";
import { PassDetail } from "./screens/PassDetail";
import { Passes } from "./screens/Passes";
import { PassRevoked } from "./screens/PassRevoked";
import { PassShare } from "./screens/PassShare";
import { StaffPass } from "./screens/StaffPass";
import { WhenSheet } from "./screens/WhenSheet";

/** Route name → screen, for the routes this feature has built. */
export const passesScreens = {
  Passes,
  NewPass,
  WhenSheet,
  PassShare,
  PassDetail,
  PassCancelled: PassRevoked,
  StaffPass,
  EventPass,
  EventGuestList,
  EventLive,
  HostRequestSheet,
} as const;
