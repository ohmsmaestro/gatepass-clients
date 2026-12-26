import { type ReactNode, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { checkConsoleLinkApi } from "@/api/auth";
import type { ApiError } from "@/api/client/request";
import type { ConsoleLink } from "@/api/interfaces/auth";
import { useFetcher } from "@/components/hooks/use-fetcher";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { PageLoader } from "@/components/ui/page-loader";
import AuthContext from "@/context/auth-context";
import AuthColumn from "./auth-column";
import type { LinkExpiredLocationState } from "./auth-navigation-state";

const LINK_ENDED_CODES = ["LINK_EXPIRED", "LINK_USED", "RESET_TOKEN_INVALID"];
const HTTP_NOT_FOUND = 404;
const HTTP_GONE = 410;

/** True when the platform says the emailed link can no longer be used. */
export function isLinkEndedError(error: ApiError): boolean {
  return (
    LINK_ENDED_CODES.includes(error.code ?? "") ||
    error.status === HTTP_GONE ||
    error.status === HTTP_NOT_FOUND
  );
}

export function linkExpiredStateFor(
  error: ApiError | null,
  linkKind: LinkExpiredLocationState["linkKind"],
): LinkExpiredLocationState {
  return {
    reason: error?.code === "LINK_USED" ? "used" : "expired",
    linkKind,
  };
}

interface ConsoleLinkGateProps {
  /** Opaque token from the emailed link. */
  token: string;
  linkKind: LinkExpiredLocationState["linkKind"];
  /** Rendered once the platform confirms the link is valid. */
  children: (consoleLink: ConsoleLink) => ReactNode;
}

/**
 * Checks an emailed link before its password form is shown
 * (`GET /auth/console/links/{token}`). An expired or used link goes to the
 * link-expired page; any other failure offers "Try again".
 *
 * An invite or approval link names its estate (`estateId`). It is kept as
 * the estate to open, so a person who already belongs to another estate
 * lands in the one the link is for once the password is set.
 */
const ConsoleLinkGate = ({
  token,
  linkKind,
  children,
}: ConsoleLinkGateProps) => {
  const { preferEstate } = AuthContext.useContainer();
  const linkRequest = useFetcher(checkConsoleLinkApi, { token }, ["token"]);

  const linkEstateId =
    linkRequest.response?.valid === true
      ? (linkRequest.response.estateId ?? null)
      : null;
  useEffect(() => {
    if (linkEstateId) {
      preferEstate(linkEstateId);
    }
  }, [linkEstateId, preferEstate]);

  if (linkRequest.error) {
    if (isLinkEndedError(linkRequest.error)) {
      return (
        <Navigate
          to="/link-expired"
          replace
          state={linkExpiredStateFor(linkRequest.error, linkKind)}
        />
      );
    }
    return (
      <AuthColumn>
        <Callout variant="danger">{linkRequest.error.message}</Callout>
        <Button
          variant="outline"
          dimension="md"
          isBlock
          onClick={() => void linkRequest.makeRequest()}
        >
          Try again
        </Button>
      </AuthColumn>
    );
  }

  if (linkRequest.isLoading || !linkRequest.response) {
    return <PageLoader />;
  }

  if (!linkRequest.response.valid) {
    return (
      <Navigate
        to="/link-expired"
        replace
        state={linkExpiredStateFor(null, linkKind)}
      />
    );
  }

  return <>{children(linkRequest.response)}</>;
};

export default ConsoleLinkGate;
