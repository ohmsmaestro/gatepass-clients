import { useQuery } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import { isEnrolmentCodeComplete } from "../../../domain/codes/setupCodes";

/**
 * `POST /guard/devices/enrol/lookup`, run once the eighth character is
 * typed. It only shows which gate the code belongs to; nothing is redeemed.
 */
export function useEnrolmentLookup(enrolmentCode: string) {
  return useQuery({
    queryKey: ["guard", "enrolmentLookup", enrolmentCode],
    queryFn: () => guardApi.lookupEnrolmentCode(enrolmentCode),
    enabled: isEnrolmentCodeComplete(enrolmentCode),
    // A code is single use and short-lived: never answer from memory.
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
