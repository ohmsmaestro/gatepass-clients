import { useQuery } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import { isPrefixedCodeComplete } from "../../../domain/codes/setupCodes";

/** `POST /guard/guards/setup/lookup`: whose `CHK-` code this is. */
export function useSetupCodeLookup(setupCode: string) {
  return useQuery({
    queryKey: ["guard", "setupCodeLookup", setupCode],
    queryFn: () => guardApi.lookupSetupCode(setupCode),
    enabled: isPrefixedCodeComplete("CHK", setupCode),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
