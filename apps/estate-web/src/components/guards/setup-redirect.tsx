/** not designed: the landing page after sign-in (EST-038; estate PRD 6.2). */
import { Navigate } from "react-router-dom";
import { getSetupChecklistApi } from "@/api/overview";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { PageLoader } from "@/components/ui/page-loader";
import AuthContext from "@/context/auth-context";
import { OVERVIEW_PATH, landingPathForSetup } from "@/utils/functions/setup";

/**
 * Index route of the console. Opens the set-up page while the estate's
 * checklist is incomplete and the user has not pressed "Skip to overview"
 * on this computer; otherwise, and whenever the checklist cannot be read,
 * opens the overview.
 */
const SetupRedirect = () => {
  const { membership } = AuthContext.useContainer();
  const checklistRequest = useFetcher(getSetupChecklistApi, {});

  if (!membership || checklistRequest.error) {
    return <Navigate to={OVERVIEW_PATH} replace />;
  }

  if (!checklistRequest.response) {
    return <PageLoader />;
  }

  return (
    <Navigate
      to={landingPathForSetup(checklistRequest.response, membership.estateId)}
      replace
    />
  );
};

export default SetupRedirect;
