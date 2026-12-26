import type { ComponentType } from "react";
import { type LandlordAction, useCan } from "../shared/access/can";
import { AccessDeniedScreen } from "../shared/states/AccessDeniedScreen";
import { analytics } from "../shared/analytics/analytics";
import { useTrackWhen } from "../shared/analytics/analytics";

/**
 * Wraps a route's screen with its required action: a role that lacks it
 * gets the access notice and the screen is never mounted, so none of its
 * queries run.
 */
export function withRequiredAction(
  action: LandlordAction,
  ScreenComponent: ComponentType,
): ComponentType {
  function GuardedScreen() {
    const isAllowed = useCan(action);
    useTrackWhen(!isAllowed, () =>
      analytics.track("lnd_gated_action_blocked", { action }),
    );
    return isAllowed ? <ScreenComponent /> : <AccessDeniedScreen />;
  }
  GuardedScreen.displayName = `Guarded(${ScreenComponent.displayName ?? ScreenComponent.name})`;
  return GuardedScreen;
}
