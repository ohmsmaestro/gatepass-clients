import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { environment } from "../../../shared/bootstrap/env";

const ONE_DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * `GET /landlord/help`: help categories, frequent questions and the support
 * contact details (146). Fresh for 24 hours; the saved copy is shown
 * offline.
 */
export function useHelp() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.help(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    staleTime: ONE_DAY_MILLISECONDS,
    queryFn: async () => {
      const { data: help } = await apiClient.GET("/landlord/help", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!help) {
        throw new Error("The help answer was empty.");
      }
      return help;
    },
  });
}

/**
 * How this build reaches support: whether "Landlord desk" is the in-app
 * chat (otherwise WhatsApp), the numbers to fall back on when the help
 * content named none, and the web page of the open-source licences.
 */
export function useSupportChannels() {
  return {
    isChatEnabled: environment.supportChat,
    fallbackPhone: environment.supportPhone,
    whatsAppNumber: environment.supportWhatsApp,
    licencesUrl: `${environment.publicWebUrl}/licences`,
  };
}
