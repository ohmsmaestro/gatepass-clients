import { useSessionStore } from "@gatepass/mobile-shell";
import { useActiveLandlordProfileStore } from "../shared/bootstrap/activeLandlordProfile";
import { needsLandlordChoice } from "../shared/bootstrap/landlordContext";
import { usePendingNavigationStore } from "../shared/bootstrap/pendingNavigation";
import { navigationRef } from "./navigationRef";
import { type LandlordTarget, openLandlordTarget } from "./targets";

/** Whether the main app is mounted and a context is chosen. */
function isMainAppReady(): boolean {
  const session = useSessionStore.getState();
  return (
    session.status === "signedIn" &&
    navigationRef.isReady() &&
    !needsLandlordChoice(
      session.memberships,
      useActiveLandlordProfileStore.getState().selectedProfileId,
    )
  );
}

/**
 * Delivers a push tap or a `gatepass://landlord/…` link (SYSTEM_DESIGN
 * section 9). In the running main app the target opens at once, above its
 * tab root; before that (cold start, signed out, set-up, "Which
 * landlord?") it is held and opened after the gate. The role guard of the
 * route decides what a caretaker sees.
 */
export function deliverLandlordTarget(target: LandlordTarget): void {
  if (isMainAppReady() && openLandlordTarget(target)) {
    return;
  }
  usePendingNavigationStore.getState().holdTarget(target);
}

/** Opens the held target, if any. Called once the main app is mounted. */
export function openHeldLandlordTarget(): void {
  if (!isMainAppReady()) {
    return;
  }
  const heldTarget = usePendingNavigationStore.getState().takeTarget();
  if (heldTarget !== null) {
    openLandlordTarget(heldTarget);
  }
}
