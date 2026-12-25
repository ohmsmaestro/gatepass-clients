/** 153 · Check your email (WebForgotSent.dc.html) */
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { consoleForgotPasswordApi } from "@/api/auth";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import { IconTile } from "@/components/auth/auth-marks";
import type { ForgotPasswordSentLocationState } from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useCountdown } from "@/components/hooks/use-countdown";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { TextButton } from "@/components/ui/text-link";
import { rateLimitMessage } from "@/utils/functions/api-error";
import {
  SUPPORT_PHONE_HREF,
  SUPPORT_PHONE_LABEL,
} from "@/utils/functions/support";
import { serverNow } from "@/utils/functions/dates";

/** "send it again" rests for a minute after each use. */
const SEND_AGAIN_INTERVAL_MILLISECONDS = 60_000;
/** Design preview only: the artboard's shortcut for the emailed link. */
const DESIGN_PREVIEW_RESET_LINK = "/reset-password/sample-reset";

const ForgotPasswordSent = () => {
  const sentState = useLocationState<ForgotPasswordSentLocationState>("email");

  // Opened directly, without an email submitted.
  if (sentState === null) {
    return <Navigate to="/forgot-password" replace />;
  }

  return <ForgotPasswordSentMessage email={sentState.email} />;
};

interface ForgotPasswordSentMessageProps {
  email: string;
}

const ForgotPasswordSentMessage = ({
  email,
}: ForgotPasswordSentMessageProps) => {
  useDocumentTitle("Check your email");
  const navigate = useNavigate();
  const sendAgainRequest = useRequest(consoleForgotPasswordApi);
  const [sendAgainAt, setSendAgainAt] = useState<number | null>(null);
  const sendAgainSecondsLeft = useCountdown(sendAgainAt);

  async function sendLinkAgain() {
    const [, error] = await sendAgainRequest.makeRequest({ email });
    if (error) {
      NotifyError(
        error.code === "RATE_LIMITED" ? rateLimitMessage(error) : error.message,
      );
      return;
    }
    setSendAgainAt(serverNow() + SEND_AGAIN_INTERVAL_MILLISECONDS);
    NotifySuccess("Sent again");
  }

  return (
    <AuthColumn>
      <BackToSignIn />
      <IconTile icon={EnvelopeIcon} />
      <AuthHeading title="Check your email">
        We sent a reset link to{" "}
        <strong className="break-all font-semibold text-content">
          {email}
        </strong>
        . It works once and expires in 30 minutes.
      </AuthHeading>

      {IS_DESIGN_PREVIEW ? (
        <Button
          variant="primary"
          dimension="md"
          isBlock
          onClick={() => navigate(DESIGN_PREVIEW_RESET_LINK)}
        >
          Open the reset link
        </Button>
      ) : null}

      <p className="text-base text-content-secondary">
        Nothing yet? Check spam, or{" "}
        <TextButton
          onClick={() => void sendLinkAgain()}
          disabled={sendAgainRequest.isLoading || sendAgainSecondsLeft > 0}
        >
          send it again
        </TextButton>
        . Still stuck? Call support on{" "}
        <a
          href={SUPPORT_PHONE_HREF}
          className="whitespace-nowrap rounded-xs font-bold text-content hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
        >
          {SUPPORT_PHONE_LABEL}
        </a>
        .
      </p>
    </AuthColumn>
  );
};

export default ForgotPasswordSent;
