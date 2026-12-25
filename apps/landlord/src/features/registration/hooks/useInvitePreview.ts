import type { AppError } from "@gatepass/api-client";
import { isInviteCode } from "@gatepass/core";
import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import type { InvitePreview } from "../../../shared/bootstrap/registrationDraft";

/** What 103 shows for a code. */
export type InviteLookup =
  | { kind: "noCode" }
  | { kind: "loading" }
  /** A landlord or caretaker invite that can be accepted. */
  | { kind: "ready"; invite: InvitePreview }
  /** A tenant or household invite: it belongs to the tenant app. */
  | { kind: "resident"; invite: InvitePreview }
  | { kind: "expired"; inviterName: string | undefined }
  | { kind: "used" }
  | { kind: "cancelled" }
  | { kind: "notFound" }
  | { kind: "failed"; error: AppError };

function lookupFromInvite(invite: InvitePreview): InviteLookup {
  if (invite.status === "EXPIRED") {
    return { kind: "expired", inviterName: invite.inviterName };
  }
  if (invite.status === "ACCEPTED") {
    return { kind: "used" };
  }
  if (invite.status === "CANCELLED") {
    return { kind: "cancelled" };
  }
  if (invite.type === "TENANT" || invite.type === "HOUSEHOLD") {
    return { kind: "resident", invite };
  }
  return { kind: "ready", invite };
}

function lookupFromError(error: AppError): InviteLookup {
  if (error.code === "INVITE_EXPIRED") {
    return { kind: "expired", inviterName: undefined };
  }
  if (error.code === "INVITE_NOT_FOUND" || error.code === "NOT_FOUND") {
    return { kind: "notFound" };
  }
  return { kind: "failed", error };
}

/**
 * Loads the public preview of an invite (`GET /public/invites/{code}`) and
 * resolves it to one state of 103 · Landlord invite.
 */
export function useInvitePreview(inviteCode: string | null) {
  const apiClient = useApiClient();
  const hasCode = inviteCode !== null && isInviteCode(inviteCode);

  const inviteQuery = useQuery({
    queryKey: queryKeys.publicInvite(inviteCode ?? ""),
    enabled: hasCode,
    retry: false,
    queryFn: async () => {
      const { data: invite } = await apiClient.GET("/public/invites/{code}", {
        params: { path: { code: inviteCode ?? "" } },
      });
      if (!invite) {
        throw new Error("The invite answer was empty.");
      }
      return invite;
    },
  });

  let lookup: InviteLookup;
  if (inviteCode === null) {
    lookup = { kind: "noCode" };
  } else if (!hasCode) {
    lookup = { kind: "notFound" };
  } else if (inviteQuery.isFetching) {
    lookup = { kind: "loading" };
  } else if (inviteQuery.error) {
    lookup = lookupFromError(toAppError(inviteQuery.error));
  } else if (inviteQuery.data) {
    lookup = lookupFromInvite(inviteQuery.data);
  } else {
    lookup = { kind: "loading" };
  }

  return { lookup, retry: () => void inviteQuery.refetch() };
}
