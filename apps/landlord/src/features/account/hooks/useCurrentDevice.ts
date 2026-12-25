import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";

/**
 * `GET /auth/devices`: the label of the phone in hand ("iPhone 14"), for
 * "Signed in as … · iPhone 14" on 142. `undefined` until it is known, and
 * when the list names no current device; the screen then says "this phone".
 */
export function useCurrentDeviceLabel() {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.devices(),
    queryFn: async () => {
      const { data: devices } = await apiClient.GET("/auth/devices");
      return devices ?? [];
    },
    select: (devices) =>
      devices.find((device) => device.current)?.label.trim() || undefined,
  });
}
