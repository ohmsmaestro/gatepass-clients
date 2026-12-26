/** 159 · Let's set up Palm Estate (WebSetupWelcome.dc.html) */
import { PhoneIcon } from "@heroicons/react/24/outline";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getSetupChecklistApi } from "@/api/overview";
import { createSetupCallRequestApi } from "@/api/settings";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRefetchOnFocus } from "@/components/hooks/use-refetch-on-focus";
import { useRequest } from "@/components/hooks/use-request";
import PageHeader from "@/components/layout/page-header";
import HowPeopleJoinPanel from "@/components/overview/how-people-join-panel";
import SetupChecklistCard from "@/components/overview/setup-checklist";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import AuthContext from "@/context/auth-context";
import {
  OVERVIEW_PATH,
  isSetupComplete,
  markSetupSkipped,
} from "@/utils/functions/setup";
import { track } from "@/utils/functions/track";

/**
 * First-run page: the set-up checklist, how people join, and a setup call.
 * It is the landing page while the checklist is incomplete and the user has
 * not pressed "Skip to overview" on this computer (EST-038).
 */
const Setup = () => {
  const navigate = useNavigate();
  const { membership } = AuthContext.useContainer();
  const checklistRequest = useFetcher(getSetupChecklistApi, {});
  const setupCallRequest = useRequest(createSetupCallRequestApi);

  // A step finished in another tab shows when the user comes back.
  useRefetchOnFocus(() => {
    void checklistRequest.makeRequest();
  });

  const setupChecklist = checklistRequest.response;
  const isComplete =
    setupChecklist !== undefined && isSetupComplete(setupChecklist);

  const stepsDone = setupChecklist?.done;
  useEffect(() => {
    if (stepsDone !== undefined) {
      track("setup_checklist_viewed", { done: stepsDone });
    }
  }, [stepsDone]);

  function skipToOverview() {
    if (!isComplete) {
      track("setup_skipped");
    }
    if (membership) {
      markSetupSkipped(membership.estateId);
    }
    navigate(OVERVIEW_PATH);
  }

  async function bookSetupCall() {
    const [, error] = await setupCallRequest.makeRequest({});
    if (error) {
      NotifyError(error.message);
      return;
    }
    track("setup_call_requested");
    NotifySuccess("We’ll call you to book a setup visit.");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Let’s set up ${membership?.name ?? "your estate"}`}
        subtitle="Most estates finish in under an hour. Guards can start the day you add them."
        actions={
          <Button variant="outline" dimension="md" onClick={skipToOverview}>
            {isComplete ? "Go to overview" : "Skip to overview"}
          </Button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.5fr_1fr]">
        <SetupChecklistCard
          setupChecklist={setupChecklist}
          error={checklistRequest.error}
          onRetry={() => void checklistRequest.makeRequest()}
        />

        <div className="space-y-4">
          <HowPeopleJoinPanel />
          <Card>
            <h2 className="text-md font-semibold text-content">Need a hand?</h2>
            <p className="mt-1 text-base text-content-secondary">
              Our Lagos team can import your units and train your guards on
              site.
            </p>
            <Button
              variant="outline"
              dimension="md"
              className="mt-4"
              isLoading={setupCallRequest.isLoading}
              onClick={bookSetupCall}
              leftSlot={() => (
                <PhoneIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Book a setup call
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Setup;
