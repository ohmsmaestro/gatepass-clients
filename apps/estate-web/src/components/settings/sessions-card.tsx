/** 203 · Settings — My account (WebAccount.dc.html): "Where you’re signed in". */
import { useState } from "react";
import { signOutDeviceApi, signOutOtherDevicesApi } from "@/api/account";
import type { ApiError } from "@/api/client/request";
import type { SignedInDevice } from "@/api/interfaces/account";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/loader";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextButton } from "@/components/ui/text-link";
import { timeAgoLabel } from "@/utils/functions/activity";

interface SessionsCardProps {
  signedInDevices: SignedInDevice[] | undefined;
  error: ApiError | null;
  onRetry: () => void;
  /** A session was signed out: the list is read again. */
  onChanged: () => void;
}

/**
 * Sessions with their place and last use. The current one carries the
 * "This computer" badge; every other one can be signed out at once, singly
 * or all together.
 */
const SessionsCard = ({
  signedInDevices,
  error,
  onRetry,
  onChanged,
}: SessionsCardProps) => {
  const signOutDeviceRequest = useRequest(signOutDeviceApi);
  const signOutOthersRequest = useRequest(signOutOtherDevicesApi);
  const [signingOutDeviceId, setSigningOutDeviceId] = useState<string | null>(
    null,
  );

  if (!signedInDevices) {
    return error ? (
      <ErrorState
        message="We couldn’t load where you’re signed in."
        onRetry={onRetry}
      />
    ) : (
      <SkeletonRows rows={3} label="Loading where you’re signed in" />
    );
  }

  if (signedInDevices.length === 0) {
    return <EmptyState title="No sessions to show" />;
  }

  const otherDevices = signedInDevices.filter(
    (signedInDevice) => !signedInDevice.current,
  );

  async function signOutDevice(signedInDevice: SignedInDevice) {
    setSigningOutDeviceId(signedInDevice.id);
    const [, signOutError] = await signOutDeviceRequest.makeRequest(
      signedInDevice.id,
    );
    setSigningOutDeviceId(null);
    if (signOutError) {
      NotifyError(signOutError.message);
      return;
    }
    NotifySuccess(`Signed out of ${signedInDevice.label}`);
    onChanged();
  }

  async function signOutEverywhereElse() {
    const [signOutResponse, signOutError] =
      await signOutOthersRequest.makeRequest(undefined);
    if (signOutError) {
      NotifyError(signOutError.message);
      return;
    }
    const signedOutCount = signOutResponse.signedOut;
    NotifySuccess(
      `Signed out of ${signedOutCount} other ${signedOutCount === 1 ? "computer" : "computers"}`,
    );
    onChanged();
  }

  return (
    <div className="space-y-4">
      <ul className="rounded-md border border-line">
        {signedInDevices.map((signedInDevice) => (
          <li
            key={signedInDevice.id}
            className="flex items-center justify-between gap-4 border-b border-line-soft px-4 py-3 last:border-b-0"
          >
            <div className="min-w-0">
              <p className="text-base font-semibold text-content">
                {signedInDevice.label}
                {signedInDevice.current ? " · this computer" : ""}
              </p>
              <p className="text-sm text-content-secondary">
                {[
                  signedInDevice.coarseLocation,
                  timeAgoLabel(signedInDevice.lastActiveAt),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {signedInDevice.current ? (
              <StatusBadge
                status="CURRENT_SESSION"
                tone="success"
                label="This computer"
              />
            ) : signingOutDeviceId === signedInDevice.id ? (
              <Spinner className="h-4 w-4 text-primary-500" />
            ) : (
              <TextButton
                aria-label={`Sign out of ${signedInDevice.label}`}
                disabled={
                  signingOutDeviceId !== null || signOutOthersRequest.isLoading
                }
                onClick={() => void signOutDevice(signedInDevice)}
              >
                Sign out
              </TextButton>
            )}
          </li>
        ))}
      </ul>
      {otherDevices.length > 0 ? (
        <Button
          variant="outline"
          dimension="md"
          className="!text-danger-fg"
          isLoading={signOutOthersRequest.isLoading}
          disabled={signingOutDeviceId !== null}
          onClick={signOutEverywhereElse}
        >
          Sign out everywhere else
        </Button>
      ) : null}
    </div>
  );
};

export default SessionsCard;
