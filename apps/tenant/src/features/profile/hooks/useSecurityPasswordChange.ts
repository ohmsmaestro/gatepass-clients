import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { afterDevicesChanged } from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import { sendWithStepUp } from "../../../lib/stepUp";
import { copy } from "../../../copy/en";
import {
  type SignedInDevice,
  changePassword,
  fetchSignedInDevices,
} from "../api/securityApi";

interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
  signOutOtherDevices: boolean;
}

export interface PasswordChangeResult {
  /** ISO time the platform accepted the change (the phone's clock). */
  changedAt: string;
  signedOutOthers: boolean;
  /** The other phones that were signed in just before; absent when not known. */
  signedOutCount?: number;
}

/**
 * "Update password": asks for the app PIN (sheet "Confirm it’s you",
 * purpose `PASSWORD_CHANGE`), then `POST /auth/password/change` with the
 * token. The answer does not say how many phones were signed out, so the
 * other phones are counted from `GET /auth/devices` just before. Throws
 * `AUTH_INVALID_CREDENTIALS`, `PASSWORD_POLICY`, `PASSWORD_REUSED`, and
 * `STEP_UP_CANCELLED` when the PIN sheet was closed.
 */
export function useChangePassword() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      currentPassword,
      newPassword,
      signOutOtherDevices,
    }: PasswordChangeInput): Promise<PasswordChangeResult> => {
      let otherPhoneCount: number | undefined;
      if (signOutOtherDevices) {
        try {
          const devices =
            queryClient.getQueryData<SignedInDevice[]>(queryKeys.devices()) ??
            (await fetchSignedInDevices(apiClient));
          otherPhoneCount = devices.filter((device) => !device.current).length;
        } catch {
          // The count is only for the sentence on the result screen.
        }
      }
      await sendWithStepUp(
        {
          purpose: "PASSWORD_CHANGE",
          title: copy.security.changePassword.pinSheetTitle,
        },
        (stepUpToken) =>
          changePassword(
            apiClient,
            { currentPassword, newPassword, signOutOtherDevices },
            stepUpToken,
          ),
      );
      return {
        changedAt: new Date().toISOString(),
        signedOutOthers: signOutOtherDevices,
        signedOutCount: otherPhoneCount,
      };
    },
    onSuccess(passwordChange) {
      analytics.track("password_changed", {
        signed_out_others: passwordChange.signedOutOthers,
      });
      void afterDevicesChanged(queryClient);
      // "Last changed" on 52 reads the account's `passwordChangedAt`.
      void reloadAccount(apiClient).catch(() => undefined);
    },
  });
}
