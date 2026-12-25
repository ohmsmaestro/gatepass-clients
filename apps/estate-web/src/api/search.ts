import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import { previewSearch } from "./search-preview";
import type { SearchQuery, SearchResponse } from "@/api/interfaces/search";

/**
 * People, houses, plates and pass codes across the estate. Any role; the
 * platform leaves a section empty when the caller's areas do not cover
 * it, and never puts a rent amount in a result.
 */
function searchEstateApi({ search }: SearchQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewSearch(search));
  }
  return handleRequest<SearchResponse>(() =>
    clientRequest().get("estate/search", { params: { q: search.trim() } }),
  );
}

export { searchEstateApi };
