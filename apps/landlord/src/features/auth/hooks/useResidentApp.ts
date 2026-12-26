import { useCallback, useState } from "react";
import { analytics } from "../../../shared/analytics/analytics";
import { useChosenRoleStore } from "../../../shared/bootstrap/chosenRole";
import { environment } from "../../../shared/bootstrap/env";
import { openAppOrStorePage } from "../../../shared/bootstrap/externalLinks";

/**
 * "Resident": residents use the tenant app (ADR-01, two binaries), so the
 * switch hands over to it, or to its store page when it is not on the
 * phone. The choice is remembered for the next launch. `isMissing` turns
 * true only when neither the app nor its store page could be opened.
 */
export function useResidentApp() {
  const [isMissing, setIsMissing] = useState(false);
  const open = useCallback(async () => {
    analytics.track("lnd_account_type_switched");
    useChosenRoleStore.getState().remember("resident");
    const handOver = await openAppOrStorePage(
      environment.tenantAppUrl,
      environment.tenantAppStoreUrl,
    );
    setIsMissing(handOver === "missing");
  }, []);
  return { open, isMissing };
}
