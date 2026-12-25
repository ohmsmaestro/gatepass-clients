/** not designed: Expired or used reset, approval or invite link (estate PRD 6.1, 6.2). */
import { LinkSlashIcon } from "@heroicons/react/24/outline";
import { useNavigate } from "react-router-dom";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import { IconTile } from "@/components/auth/auth-marks";
import type { LinkExpiredLocationState } from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import Button from "@/components/ui/button";
import {
  SUPPORT_PHONE_HREF,
  SUPPORT_PHONE_LABEL,
} from "@/utils/functions/support";

const LinkExpired = () => {
  const navigate = useNavigate();
  const linkState = useLocationState<LinkExpiredLocationState>("reason");
  const title =
    linkState?.reason === "used"
      ? "This link was already used"
      : "This link has expired";
  useDocumentTitle(title);

  const isWelcomeLink = linkState?.linkKind === "welcome";

  return (
    <AuthColumn>
      <BackToSignIn />
      <IconTile icon={LinkSlashIcon} />
      {isWelcomeLink ? (
        <AuthHeading title={title}>
          Ask us to send it again:{" "}
          <a
            href={SUPPORT_PHONE_HREF}
            className="whitespace-nowrap rounded-xs font-bold text-content hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
          >
            {SUPPORT_PHONE_LABEL}
          </a>
        </AuthHeading>
      ) : (
        <>
          <AuthHeading title={title}>
            A reset link works once and expires in 30 minutes.
          </AuthHeading>
          <Button
            variant="primary"
            dimension="md"
            isBlock
            onClick={() => navigate("/forgot-password")}
          >
            Send a new link
          </Button>
        </>
      )}
    </AuthColumn>
  );
};

export default LinkExpired;
