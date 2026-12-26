import { AppError } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { afterHouseholdChanged } from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import {
  type HouseholdMember,
  type HouseholdPermissionCode,
  type InviteHouseholdMemberRequest,
  fetchHousehold,
  inviteHouseholdMember,
  removeHouseholdMember,
  resendHouseholdInvite,
  updateHouseholdMember,
} from "../api/householdApi";

function householdKey() {
  return queryKeys.household(useSessionStore.getState().activeTenancyId ?? "");
}

function refreshHousehold(queryClient: ReturnType<typeof useQueryClient>) {
  const tenancyId = useSessionStore.getState().activeTenancyId;
  if (tenancyId !== null) {
    void afterHouseholdChanged(queryClient, tenancyId);
  }
}

/**
 * "Send invite": `POST /tenant/household/invites` with the
 * `Idempotency-Key` of this form's submission. The pending member goes
 * into the cached list at once, so the card is there on return. Throws
 * `PHONE_ALREADY_MEMBER` and `HOUSEHOLD_LIMIT` as `AppError`.
 */
export function useInviteHouseholdMember() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      request,
      idempotencyKey,
    }: {
      request: InviteHouseholdMemberRequest;
      idempotencyKey: string;
    }) => inviteHouseholdMember(apiClient, request, idempotencyKey),
    onSuccess(inviteAnswer, { request }) {
      analytics.track("household_member_invited", {
        permissions: [...request.permissions].sort().join("+"),
        relationship: request.relationship,
      });
      queryClient.setQueryData<HouseholdMember[]>(
        householdKey(),
        (cachedMembers) =>
          cachedMembers &&
          !cachedMembers.some((member) => member.id === inviteAnswer.member.id)
            ? [...cachedMembers, inviteAnswer.member]
            : cachedMembers,
      );
      refreshHousehold(queryClient);
    },
  });
}

/** "Resend invite": `POST /tenant/household/invites/{id}/resend`. Throws `INVITE_NOT_RESENDABLE`. */
export function useResendHouseholdInvite() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: string) => resendHouseholdInvite(apiClient, inviteId),
    onSettled() {
      refreshHousehold(queryClient);
    },
  });
}

/**
 * A permission switch of the member sheet: `PATCH
 * /tenant/household/{memberId}` with `If-Match`. Optimistic (a wrong guess
 * is harmless): the switch moves first and returns when the platform
 * refuses. When the member changed elsewhere the fresh version is read and
 * the same permissions are sent once more; a second conflict is thrown.
 */
export function useUpdateHouseholdMember() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      memberId,
      version,
      permissions,
    }: {
      memberId: string;
      version: number;
      permissions: HouseholdPermissionCode[];
    }) => {
      try {
        return await updateHouseholdMember(
          apiClient,
          memberId,
          version,
          permissions,
        );
      } catch (thrownValue) {
        if (
          !(thrownValue instanceof AppError) ||
          thrownValue.code !== "CONFLICT_STALE_VERSION"
        ) {
          throw thrownValue;
        }
        const currentMembers = await fetchHousehold(apiClient);
        const currentMember = currentMembers.find(
          (member) => member.id === memberId,
        );
        if (currentMember?.version === undefined) {
          throw thrownValue;
        }
        return updateHouseholdMember(
          apiClient,
          memberId,
          currentMember.version,
          permissions,
        );
      }
    },
    onMutate({ memberId, permissions }) {
      const membersKey = householdKey();
      const previousMembers =
        queryClient.getQueryData<HouseholdMember[]>(membersKey);
      queryClient.setQueryData<HouseholdMember[]>(membersKey, (cachedMembers) =>
        cachedMembers?.map((member) =>
          member.id === memberId ? { ...member, permissions } : member,
        ),
      );
      return { membersKey, previousMembers };
    },
    onError(_error, _variables, context) {
      if (context) {
        queryClient.setQueryData(context.membersKey, context.previousMembers);
      }
      refreshHousehold(queryClient);
    },
    onSuccess(savedMember, _variables, context) {
      analytics.track("household_member_changed", { change: "permissions" });
      queryClient.setQueryData<HouseholdMember[]>(
        context.membersKey,
        (cachedMembers) =>
          cachedMembers?.map((member) =>
            member.id === savedMember.id ? savedMember : member,
          ),
      );
    },
  });
}

/**
 * "Remove": `DELETE /tenant/household/{memberId}`. Not optimistic: the
 * card leaves the list when the platform has removed the member.
 */
export function useRemoveHouseholdMember() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => removeHouseholdMember(apiClient, memberId),
    onSuccess(_unused, memberId) {
      analytics.track("household_member_changed", { change: "removed" });
      queryClient.setQueryData<HouseholdMember[]>(
        householdKey(),
        (cachedMembers) =>
          cachedMembers?.filter((member) => member.id !== memberId),
      );
      refreshHousehold(queryClient);
    },
  });
}
