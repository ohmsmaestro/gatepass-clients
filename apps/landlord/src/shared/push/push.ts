import { type PushRegistrar, useApiClient } from "@gatepass/mobile-shell";
import { createExpoPushRegistrar } from "@gatepass/mobile-shell/native";
import { useMemo } from "react";

/** The push registrar bound to the app's API client. */
export function usePushRegistrar(): PushRegistrar {
  const apiClient = useApiClient();
  return useMemo(() => createExpoPushRegistrar(apiClient), [apiClient]);
}
