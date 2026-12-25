import { firstNameOf } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { useTenantContext } from "../../../lib/access";
// The hook file, not the feature index: the index pulls in the home
// screens, which import this feature (an import cycle).
import { useHome } from "../../home/hooks/useHome";

/**
 * The names a pass is drawn with that the pass itself does not carry: the
 * unit and estate of the active home and the signed-in user.
 */
export function usePassHome(): {
  unitLabel: string;
  estateName: string;
  /** First name of the signed-in user. */
  viewerFirstName: string;
  viewerFullName: string;
} {
  const tenantContext = useTenantContext();
  const user = useSessionStore((session) => session.user);
  return {
    unitLabel: tenantContext?.unitLabel ?? "",
    estateName: tenantContext?.estateName ?? "",
    viewerFirstName: user ? firstNameOf(user.firstName) : "",
    viewerFullName: user ? `${user.firstName} ${user.lastName}` : "",
  };
}

/**
 * First name of the tenant of the active home, for "Ask Adaeze to turn on
 * passes for you." (`GET /tenant/home`, `ownerFirstName`). `undefined`
 * until Home has answered.
 */
export function useOwnerFirstName(): string | undefined {
  const homeQuery = useHome({ isOnScreen: false });
  return homeQuery.data?.ownerFirstName || undefined;
}
