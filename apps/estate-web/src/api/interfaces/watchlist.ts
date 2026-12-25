import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/watchlist`: 166 · Watchlist. People and vehicles a guard
 * must stop or be warned about; the gate phones hold the list offline.
 */
export type WatchlistListResponse = Schema<"EstateWatchlistListResponse">;
export type WatchlistEntry = Schema<"EstateWatchlistEntry">;
export type WatchlistAction = Schema<"EstateWatchlistAction">;
export type WatchlistLasts = Schema<"EstateWatchlistLasts">;
export type WatchlistTabCounts = WatchlistListResponse["tabCounts"];
export type WatchlistTab = "ACTIVE" | "EXPIRED";

/** Query of the list; empty text means "not filtered". */
export interface WatchlistQuery {
  tab: WatchlistTab;
  search: string;
  page: number;
}

/** `POST /estate/watchlist`: 167 · Watchlist — ban a visitor. */
export type WatchlistCreateRequest = Schema<"EstateWatchlistCreateRequest">;
