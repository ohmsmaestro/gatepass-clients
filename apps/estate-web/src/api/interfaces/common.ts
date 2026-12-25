import type { Schema } from "@gatepass/api-client";

/**
 * Types are generated from the platform OpenAPI contract in
 * `@gatepass/api-client` and re-exported per domain from this folder, so
 * field names always mirror the backend JSON.
 */
export type ApiErrorEnvelope = Schema<"Error">;
export type ApiErrorDetail = Schema<"ErrorDetail">;

export interface PaginationMetadata {
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface Paged<Item> {
  items: Item[];
  page: PaginationMetadata;
}
