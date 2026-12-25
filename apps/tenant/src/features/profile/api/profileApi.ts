import type { GatepassApiClient, Schema } from "@gatepass/api-client";

/**
 * The profile requests of Personal details (50) as plain functions over
 * the typed client; the hooks wrap them. They act on the account, not on a
 * home, and throw `AppError` when the platform refuses.
 */
export type ProfileUser = Schema<"AuthUser">;
export type ProfileChanges = Schema<"AuthUpdateMeRequest">;

/**
 * `PATCH /auth/me`: a partial update of the user's own profile. Throws
 * `PROFILE_FIELD_LOCKED`, `VALIDATION_FAILED` (per field; `photoFileId`
 * with issue `FILE_NOT_USABLE` when the photo's bytes have not arrived)
 * and `CONFLICT_STALE_VERSION`.
 */
export async function updateProfile(
  apiClient: GatepassApiClient,
  changes: ProfileChanges,
): Promise<ProfileUser> {
  const { data: user } = await apiClient.PATCH("/auth/me", { body: changes });
  if (!user) {
    throw new Error("The profile answer was empty.");
  }
  return user;
}
