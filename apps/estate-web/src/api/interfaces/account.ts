import type { Schema } from "@gatepass/api-client";

/** `PATCH /auth/me`: 203 · Settings — My account. */
export type UpdateAccountRequest = Schema<"AuthUpdateMeRequest">;

/** `GET /auth/devices`: "Where you’re signed in". */
export type SignedInDevice = Schema<"AuthDevice">;
export type SignOutOthersResponse = Schema<"AuthSignOutOthersResponse">;

/** `POST /auth/password/change`: 204 · Settings — Change password. */
export type PasswordChangeRequest = Schema<"AuthPasswordChangeRequest">;
export type PasswordChangeResponse = Schema<"AuthPasswordChangeResponse">;

/** `POST /estate/files`: a pre-signed upload for the profile photo. */
export type FileUploadSlotRequest = Schema<"EstateFileCreateRequest">;
export type FileUploadSlot = Schema<"EstateFileUploadSlot">;

export interface ProfilePhotoUpload {
  photoFile: File;
}

export interface ProfilePhotoUploadResult {
  fileId: string;
}
