import { useApiClient } from "@gatepass/mobile-shell";
import { createAppPin } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";

/** `PUT /auth/pin` for the account's first PIN; throws `PIN_WEAK` as `AppError`. */
export function useCreatePin() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: (pin: string) => createAppPin({ apiClient, pin }),
  });
}
