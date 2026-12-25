import type { Schema } from "@gatepass/api-client";

/** `POST /public/estate-requests`: 156 · Register your estate. */
export type EstateRequestCreateRequest =
  Schema<"PublicEstateRequestCreateRequest">;
export type EstateRequestCreateResponse =
  Schema<"PublicEstateRequestCreateResponse">;
export type RequesterRole = Schema<"PublicRequesterRole">;

/** `GET /public/status`: whether Gatepass is working, per component. */
export type PublicStatus = Schema<"PublicStatus">;
export type PublicStatusComponent = Schema<"PublicStatusComponent">;

/** `GET /public/help`: how to reach Gatepass support; needs no session. */
export type PublicHelp = Schema<"PublicHelp">;
export type PublicHelpContact = Schema<"PublicHelpContact">;
