import { useState } from "react";
import type { LandlordInvite } from "@/api/interfaces/landlords";
import { resendLandlordInviteApi } from "@/api/landlords";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import {
  inviteResendErrorMessage,
  inviteResentMessage,
} from "@/utils/functions/people";
import { track } from "@/utils/functions/track";

/** Copies an invite link; the toast says whether it worked. */
export async function copyInviteLink(inviteUrl: string) {
  try {
    await navigator.clipboard.writeText(inviteUrl);
    track("invite_link_copied");
    NotifySuccess("Link copied");
  } catch {
    NotifyError("We couldn’t copy the link. Copy it from the invite message.");
  }
}

/**
 * Sending a landlord's invite again (185 · Landlords, 186 · landlord
 * detail). A resend answers a new invite with a new link and expiry; the
 * old link stops working, so the caller reads its list again.
 */
export function useResendInvite(onResent: (invite: LandlordInvite) => void) {
  const resendRequest = useRequest(resendLandlordInviteApi);
  const [resendingInviteId, setResendingInviteId] = useState<string | null>(
    null,
  );

  async function resendInvite(inviteId: string) {
    setResendingInviteId(inviteId);
    const [invite, error] = await resendRequest.makeRequest(inviteId);
    setResendingInviteId(null);
    if (error) {
      NotifyError(inviteResendErrorMessage(error));
      return;
    }
    track("landlord_invite_resent");
    NotifySuccess(inviteResentMessage(invite.expiresAt));
    onResent(invite);
  }

  return { resendingInviteId, resendInvite };
}
