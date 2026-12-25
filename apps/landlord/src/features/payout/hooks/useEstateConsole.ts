import { useSessionStore } from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { Linking } from "react-native";
import { environment } from "../../../shared/bootstrap/env";

/**
 * The "Estate console" shortcut of 133: only an estate team member has
 * it, and it opens the web console in the browser. `open` resolves `false`
 * when the browser could not be opened.
 */
export function useEstateConsole() {
  const isEstateTeamMember = useSessionStore(
    (session) =>
      session.memberships?.estates.some(
        (estateMembership) => estateMembership.status !== "SUSPENDED",
      ) ?? false,
  );
  const open = useCallback(async () => {
    try {
      await Linking.openURL(environment.estateConsoleUrl);
      return true;
    } catch {
      return false;
    }
  }, []);
  return { isEstateTeamMember, open };
}

/** Whether "Tenant app" is offered: a tenancy or a household membership. */
export function useHasResidentMembership(): boolean {
  return useSessionStore(
    (session) =>
      (session.memberships?.tenancies.length ?? 0) > 0 ||
      (session.memberships?.householdOf.length ?? 0) > 0,
  );
}
