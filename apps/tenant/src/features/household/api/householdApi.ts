import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The household requests as plain functions over the typed client; the
 * hooks wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 */
export type HouseholdMember = Schema<"TenantHouseholdMember">;

/** Everyone in the home besides the tenant: `GET /tenant/household`. */
export async function fetchHousehold(
  apiClient: GatepassApiClient,
): Promise<HouseholdMember[]> {
  const { data: members } = await apiClient.GET("/tenant/household", {
    params: { header: tenancyHeader() },
  });
  if (!members) {
    throw new Error("The household answer was empty.");
  }
  return members;
}

export type HouseholdPermissionCode = HouseholdMember["permissions"][number];
export type InviteHouseholdMemberRequest =
  Schema<"TenantInviteHouseholdMemberRequest">;
export type HouseholdInviteAnswer = Schema<"TenantHouseholdInviteResponse">;

/**
 * "Send invite": `POST /tenant/household/invites` with the
 * `Idempotency-Key` of this form's submission. Throws `HOUSEHOLD_LIMIT`
 * and `PHONE_ALREADY_MEMBER`.
 */
export async function inviteHouseholdMember(
  apiClient: GatepassApiClient,
  request: InviteHouseholdMemberRequest,
  idempotencyKey: string,
): Promise<HouseholdInviteAnswer> {
  const { data: inviteAnswer } = await apiClient.POST(
    "/tenant/household/invites",
    {
      params: {
        // The contract types name only the tenancy header here; the
        // platform reads the key on every state-changing request.
        header: {
          ...tenancyHeader(),
          "Idempotency-Key": idempotencyKey,
        } as ReturnType<typeof tenancyHeader>,
      },
      body: request,
    },
  );
  if (!inviteAnswer) {
    throw new Error("The household invite answer was empty.");
  }
  return inviteAnswer;
}

/** "Resend invite": `POST /tenant/household/invites/{id}/resend`. Throws `INVITE_NOT_RESENDABLE`. */
export async function resendHouseholdInvite(
  apiClient: GatepassApiClient,
  inviteId: string,
): Promise<HouseholdInviteAnswer> {
  const { data: inviteAnswer } = await apiClient.POST(
    "/tenant/household/invites/{id}/resend",
    { params: { header: tenancyHeader(), path: { id: inviteId } } },
  );
  if (!inviteAnswer) {
    throw new Error("The household invite answer was empty.");
  }
  return inviteAnswer;
}

/**
 * A permission switch: `PATCH /tenant/household/{memberId}` with
 * `If-Match`. Throws `CONFLICT_STALE_VERSION` when the member changed
 * elsewhere.
 */
export async function updateHouseholdMember(
  apiClient: GatepassApiClient,
  memberId: string,
  version: number,
  permissions: HouseholdPermissionCode[],
): Promise<HouseholdMember> {
  const { data: member } = await apiClient.PATCH(
    "/tenant/household/{memberId}",
    {
      params: {
        path: { memberId },
        header: { ...tenancyHeader(), "If-Match": String(version) },
      },
      body: { permissions },
    },
  );
  if (!member) {
    throw new Error("The household member answer was empty.");
  }
  return member;
}

/** "Remove from household": `DELETE /tenant/household/{memberId}`. */
export async function removeHouseholdMember(
  apiClient: GatepassApiClient,
  memberId: string,
): Promise<void> {
  await apiClient.DELETE("/tenant/household/{memberId}", {
    params: { header: tenancyHeader(), path: { memberId } },
  });
}
