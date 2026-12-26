import { useApiClient } from "@gatepass/mobile-shell";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

const SEARCH_DEBOUNCE_MILLISECONDS = 300;
const MINIMUM_SEARCH_LENGTH = 2;

/**
 * `GET /landlord/properties?q=`: the ids of the properties that match the
 * search by their own name, by a unit or by a tenant. It runs 300 ms after
 * the last key press, from two characters. 112 filters names and addresses
 * on the phone at once and adds these when they arrive; without a
 * connection only the filter on the phone applies.
 */
export function usePropertySearch(searchText: string) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const trimmedText = searchText.trim();
  const [debouncedText, setDebouncedText] = useState(trimmedText);
  useEffect(() => {
    const debounceTimer = setTimeout(
      () => setDebouncedText(trimmedText),
      SEARCH_DEBOUNCE_MILLISECONDS,
    );
    return () => clearTimeout(debounceTimer);
  }, [trimmedText]);

  const isSearching = debouncedText.length >= MINIMUM_SEARCH_LENGTH;
  const searchQuery = useQuery({
    queryKey: [
      ...queryKeys.properties(landlordProfileId ?? ""),
      "search",
      debouncedText.toLowerCase(),
    ],
    enabled: isSearching && landlordProfileId !== null,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data: searchResult } = await apiClient.GET(
        "/landlord/properties",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            query: { q: debouncedText },
          },
        },
      );
      if (!searchResult) {
        throw new Error("The property search answer was empty.");
      }
      return new Set<string>([
        ...searchResult.items.map((property) => property.id),
        ...(searchResult.matches?.units ?? []).map(
          (unitMatch) => unitMatch.propertyId,
        ),
        ...(searchResult.matches?.tenants ?? []).map(
          (tenantMatch) => tenantMatch.propertyId,
        ),
      ]);
    },
  });

  // One event per answered search text.
  const matchedCount = searchQuery.data?.size;
  const answeredText = searchQuery.isPlaceholderData ? null : debouncedText;
  useEffect(() => {
    if (isSearching && answeredText !== null && matchedCount !== undefined) {
      analytics.track("lnd_property_search", { has_results: matchedCount > 0 });
    }
  }, [isSearching, answeredText, matchedCount]);

  return {
    /** Ids matched by the platform, or `null` when there is no answer to use. */
    matchedPropertyIds:
      isSearching && trimmedText.length >= MINIMUM_SEARCH_LENGTH
        ? (searchQuery.data ?? null)
        : null,
    /** The answer for the text on screen is still on its way. */
    isSearchPending:
      trimmedText.length >= MINIMUM_SEARCH_LENGTH &&
      (trimmedText !== debouncedText || searchQuery.isFetching),
  };
}
