import { designRouteScreens } from "@gatepass/mobile-shell";
import { landlordRouteRegistry } from "./route-registry";

/**
 * Root-level screens pushed above the tabs, so the tab bar is not animated
 * away and back: 113, 114, 116, 117, 119–127, 129, 131, 132, 134–136,
 * 138–148 and the not-designed flow screens.
 */
export const flowScreens = designRouteScreens(
  landlordRouteRegistry,
  "Root",
  "Flow",
);

/** Root-level transparent modals: 149 and the not-designed sheets. */
export const sheetScreens = designRouteScreens(
  landlordRouteRegistry,
  "Root",
  "Sheets",
);
