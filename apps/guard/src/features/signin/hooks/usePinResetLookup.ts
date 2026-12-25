import { useQuery } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import { isPrefixedCodeComplete } from "../../../domain/codes/setupCodes";

/** `POST /guard/guards/pin-reset/lookup`: whose `RST-` code this is. */
export function usePinResetLookup(resetCode: string) {
  return useQuery({
    queryKey: ["guard", "pinResetLookup", resetCode],
    queryFn: () => guardApi.lookupPinResetCode(resetCode),
    enabled: isPrefixedCodeComplete("RST", resetCode),
    // A code is single use and short-lived: never answer from memory.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
