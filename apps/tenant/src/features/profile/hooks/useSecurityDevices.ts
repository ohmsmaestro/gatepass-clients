import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type SignedInDevice,
  fetchSignedInDevices,
  signOutDevice,
} from "../api/securityApi";

/** Every phone signed in to the account: `GET /auth/devices`, always read fresh. */
export function useSignedInDevices() {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.devices(),
    staleTime: staleTimes.devices,
    queryFn: () => fetchSignedInDevices(apiClient),
  });
}

/**
 * "Sign out" on another phone: `DELETE /auth/devices/{id}`, at once and
 * without a dialog. The row leaves the list on the platform's answer.
 */
export function useSignOutDevice() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (device: SignedInDevice) => signOutDevice(apiClient, device.id),
    onSuccess(_unused, device) {
      analytics.track("device_signed_out");
      queryClient.setQueryData<SignedInDevice[]>(
        queryKeys.devices(),
        (devices) =>
          devices?.filter((listedDevice) => listedDevice.id !== device.id),
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.devices() });
    },
  });
}
