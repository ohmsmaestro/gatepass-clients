import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type { PreviewResult } from "./people-preview";
import {
  previewCreateWatchlistEntry,
  previewRemoveWatchlistEntry,
  previewWatchlist,
} from "./watchlist-preview";
import type {
  WatchlistCreateRequest,
  WatchlistEntry,
  WatchlistListResponse,
  WatchlistQuery,
} from "@/api/interfaces/watchlist";

/** Rows a page of the watchlist holds; the platform's default. */
export const WATCHLIST_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * The watchlist by tab: entries guards are warned about now, and those
 * that have ended. Gates & incidents roles (`x-roles`).
 */
function getWatchlistApi(watchlistQuery: WatchlistQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewWatchlist(watchlistQuery));
  }
  return handleRequest<WatchlistListResponse>(() =>
    clientRequest().get("estate/watchlist", {
      params: {
        tab: watchlistQuery.tab,
        q: watchlistQuery.search.trim() || undefined,
        page: watchlistQuery.page,
        size: WATCHLIST_PAGE_SIZE,
      },
    }),
  );
}

/**
 * Adds a person or vehicle; every gate phone has it within a minute.
 * `WATCHLIST_NEEDS_IDENTIFIER` when the entry has nothing a guard could
 * match it by.
 */
function createWatchlistEntryApi(createRequest: WatchlistCreateRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateWatchlistEntry(createRequest));
  }
  return handleRequest<WatchlistEntry>(() =>
    clientRequest().post("estate/watchlist", createRequest),
  );
}

/** Removes an entry early; guards stop seeing its warning within a minute. */
function removeWatchlistEntryApi(entryId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewRemoveWatchlistEntry(entryId));
  }
  return handleRequest<null>(() =>
    clientRequest().delete(`estate/watchlist/${encodeURIComponent(entryId)}`),
  );
}

export { getWatchlistApi, createWatchlistEntryApi, removeWatchlistEntryApi };
