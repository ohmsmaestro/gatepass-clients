/** not designed: "Setup: 2 of 6 done · Continue" on the overview (EST-038; estate PRD 6.2, OQ-08). */
import { getSetupChecklistApi } from "@/api/overview";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { TextLink } from "@/components/ui/text-link";
import { SETUP_PATH, isSetupComplete } from "@/utils/functions/setup";

/**
 * The way back to the set-up page after "Skip to overview": one line above
 * the overview's figures until every step of the checklist is done. Shows
 * nothing while the checklist is loading or cannot be read.
 */
const SetupStrip = () => {
  const checklistRequest = useFetcher(getSetupChecklistApi, {});
  const setupChecklist = checklistRequest.response;

  if (!setupChecklist || isSetupComplete(setupChecklist)) {
    return null;
  }

  return (
    <p className="flex flex-wrap items-center gap-x-1.5 rounded-md border border-line bg-white px-4 py-2.5 text-base text-content">
      <span>
        Setup: {setupChecklist.done} of {setupChecklist.total} done
      </span>
      <span className="text-content-muted" aria-hidden="true">
        ·
      </span>
      <TextLink to={SETUP_PATH}>Continue</TextLink>
    </p>
  );
};

export default SetupStrip;
