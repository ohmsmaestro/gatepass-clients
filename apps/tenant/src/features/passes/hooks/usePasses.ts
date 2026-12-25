import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { type PassListTab, queryKeys, staleTimes } from "../../../data/keys";
import {
  fetchFileUrl,
  fetchPass,
  fetchPassOptions,
  fetchPassPage,
} from "../api/passesApi";
import { rememberOfflinePassContext } from "../offline/offlinePassCreation";

/** A read URL of a file lives a few minutes; it is asked for again after this. */
const FILE_URL_STALE_MILLISECONDS = 4 * 60_000;

/**
 * One tab of the passes list: `GET /tenant/passes?tab=`, 25 per page, with
 * the unit's gate summary on every page. Disabled without an active home.
 */
export function usePasses(tab: PassListTab, options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useInfiniteQuery({
    queryKey: queryKeys.passes(activeTenancyId ?? "", tab),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.passes,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPassPage(apiClient, tab, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}

/** One pass with its activity: `GET /tenant/passes/{id}`. */
export function usePass(passId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.pass(activeTenancyId ?? "", passId ?? ""),
    enabled: activeTenancyId !== null && passId !== undefined,
    staleTime: staleTimes.pass,
    queryFn: () => fetchPass(apiClient, passId ?? ""),
  });
}

/**
 * Form data of a new pass: limits, gates, recent guests (`GET
 * /tenant/pass-options`). The reserved gate codes and the signing details
 * that come with it are put in the phone's encrypted store, so a pass can
 * be signed later without internet.
 */
export function usePassOptions(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.passOptions(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.passOptions,
    queryFn: async () => {
      const passOptions = await fetchPassOptions(apiClient);
      if (activeTenancyId !== null) {
        await rememberOfflinePassContext(activeTenancyId, passOptions);
      }
      return passOptions;
    },
  });
}

/** The read URL of a gate photo: `GET /tenant/files/{id}`. */
export function useFileUrl(fileId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.file(activeTenancyId ?? "", fileId ?? ""),
    enabled: activeTenancyId !== null && fileId !== undefined,
    staleTime: FILE_URL_STALE_MILLISECONDS,
    gcTime: FILE_URL_STALE_MILLISECONDS,
    retry: false,
    queryFn: () => fetchFileUrl(apiClient, fileId ?? ""),
  });
}
