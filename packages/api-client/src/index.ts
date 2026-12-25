export type { components, operations, paths } from "./generated/schema";
export * from "./app-error";
export * from "./client";

import type { components } from "./generated/schema";

/** Shorthand for a schema of the contract: `Schema<"Me">`. */
export type Schema<SchemaName extends keyof components["schemas"]> =
  components["schemas"][SchemaName];
