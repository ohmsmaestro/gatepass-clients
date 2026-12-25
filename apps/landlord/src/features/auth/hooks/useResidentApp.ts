import { useCallback, useState } from "react";
import { environment } from "../../../shared/bootstrap/env";
import { openInstalledApp } from "../../../shared/bootstrap/externalLinks";

/**
 * "Resident": residents use the tenant app (ADR-01, two binaries), so the
 * switch hands over to it. `isMissing` turns true when it is not installed.
 */
export function useResidentApp() {
  const [isMissing, setIsMissing] = useState(false);
  const open = useCallback(async () => {
    const wasOpened = await openInstalledApp(environment.tenantAppUrl);
    setIsMissing(!wasOpened);
  }, []);
  return { open, isMissing };
}
