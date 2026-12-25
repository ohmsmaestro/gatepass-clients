/** not designed: "Copy last week" on 178 · Shift roster (WebShifts.dc.html) (estate PRD 6.7). */
import { addDaysToDayKey, plural } from "@gatepass/core";
import { copyLastWeekRosterApi, getRosterApi } from "@/api/roster";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  DAYS_PER_WEEK,
  assignedShiftCount,
  shortWeekRangeLabel,
} from "@/utils/functions/roster";

interface CopyWeekDialogProps {
  isOpen: boolean;
  /** Monday of the week shown, which receives the copies. */
  weekStart: string;
  onClose: () => void;
  /** Shifts were copied: the grid is stale. */
  onCopied: () => void;
}

/**
 * `/roster?modal=copy-week`: confirms copying last week's assignments
 * into the empty slots of the shown week. The copies are drafts and a
 * slot that already has a guard is never overwritten. The count in the
 * question is last week's assigned shifts.
 */
const CopyWeekDialog = ({
  isOpen,
  weekStart,
  onClose,
  onCopied,
}: CopyWeekDialogProps) => {
  const lastWeekStart = addDaysToDayKey(weekStart, -DAYS_PER_WEEK);
  const lastWeekRequest = useFetcher(
    getRosterApi,
    { weekStart: isOpen ? lastWeekStart : "" },
    ["weekStart"],
  );
  const copyRequest = useRequest(copyLastWeekRosterApi);
  const lastWeekShiftCount =
    lastWeekRequest.response && !lastWeekRequest.error
      ? assignedShiftCount(lastWeekRequest.response)
      : null;
  const lastWeekLabel = shortWeekRangeLabel(lastWeekStart);
  const hasNothingToCopy = lastWeekShiftCount === 0;

  async function copyLastWeek() {
    const [copyResponse, error] = await copyRequest.makeRequest(weekStart);
    if (error) {
      NotifyError(
        isAccessDeniedError(error)
          ? NO_PERMISSION_MESSAGE
          : error.status === 404
            ? "Copying last week isn’t available yet."
            : error.message,
      );
      return;
    }
    if (copyResponse.created === 0) {
      NotifySuccess("Nothing to copy · every slot already has a guard");
    } else {
      NotifySuccess(
        `${plural(copyResponse.created, "shift")} copied · not published yet`,
      );
    }
    onCopied();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        hasNothingToCopy
          ? `No shifts to copy from ${lastWeekLabel}`
          : lastWeekShiftCount === null
            ? `Copy last week’s shifts from ${lastWeekLabel}?`
            : `Copy ${plural(lastWeekShiftCount, "shift")} from ${lastWeekLabel}?`
      }
      description={
        hasNothingToCopy
          ? "Last week’s roster has no guards on it."
          : "You can change them before publishing."
      }
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            dimension="md"
            isLoading={copyRequest.isLoading}
            disabled={hasNothingToCopy}
            onClick={() => void copyLastWeek()}
          >
            Copy last week
          </Button>
        </>
      }
    />
  );
};

export default CopyWeekDialog;
