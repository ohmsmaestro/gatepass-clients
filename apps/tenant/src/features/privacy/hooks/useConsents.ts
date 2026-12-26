import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type Consent,
  type ConsentType,
  fetchConsents,
  saveConsent,
} from "../api/privacyApi";

/** The user's consents: `GET /auth/consents` (60). */
export function useConsents() {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.consents(),
    staleTime: staleTimes.consents,
    queryFn: () => fetchConsents(apiClient),
  });
}

/**
 * A consent switch: `PUT /auth/consents`, saved at once. Optimistic (a
 * wrong guess is harmless): the switch moves first and returns to where it
 * was when the platform refuses; the caller shows the toast from `onError`.
 */
export function useSaveConsent() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      consentType,
      isGranted,
    }: {
      consentType: ConsentType;
      isGranted: boolean;
    }) => saveConsent(apiClient, consentType, isGranted),
    async onMutate({ consentType, isGranted }) {
      const consentsKey = queryKeys.consents();
      await queryClient.cancelQueries({ queryKey: consentsKey });
      const previousConsents = queryClient.getQueryData<Consent[]>(consentsKey);
      queryClient.setQueryData<Consent[]>(consentsKey, (consents = []) => {
        const changedConsent: Consent = {
          type: consentType,
          granted: isGranted,
          at: new Date().toISOString(),
        };
        return consents.some((consent) => consent.type === consentType)
          ? consents.map((consent) =>
              consent.type === consentType ? changedConsent : consent,
            )
          : [...consents, changedConsent];
      });
      return { previousConsents };
    },
    onError(_error, _change, context) {
      if (context) {
        queryClient.setQueryData(
          queryKeys.consents(),
          context.previousConsents,
        );
      }
    },
    onSuccess(consents, { consentType, isGranted }) {
      analytics.track("consent_changed", {
        type: consentType,
        granted: isGranted,
      });
      queryClient.setQueryData(queryKeys.consents(), consents);
    },
  });
}
