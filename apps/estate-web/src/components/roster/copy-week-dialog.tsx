/** not designed: "Copy last week" on 178 · Shift roster (WebShifts.dc.html) (estate PRD 6.7). */
import { useEffect, useState } from "react";
import { addDaysToDayKey, plural } from "@gatepass/core";
import type { RosterCopyResponse } from "@/api/interfaces/roster";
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
  copySkippedText,
  shortWeekRangeLabel,
} from "@/utils/functions/roster";
import { track } from "@/utils/functions/track";

interface CopyWeekDialogProps {
  isOpen: boolean;
  /** Monday of the week shown, which receives the copies. */
  weekStart: string;
  onClose: () => void;
  /** The copy ran: the grid is stale. The dialog closes itself. */
  onCopied: () => void;
}

/**
 * `/roster?modal=copy-week`: confirms copying last week's assignments
 * into the empty slots of the shown week. The copies are drafts and a
 * slot that already has a guard is never overwritten. The count in the
 * question is last week's assigned shifts. When the platform left some
 * assignments out (`skipped[]`) the dialog stays open and lists each with
 * its reason.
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
  /** The answer of a copy that left assignments out; `null` otherwise. */
  const [copyOutcome, setCopyOutcome] = useState<RosterCopyResponse | null>(
    null,
  );
  useEffect(() => {
    if (!isOpen) {
      setCopyOutcome(null);
    }
  }, [isOpen]);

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
    onCopied();
    const skippedShifts = copyResponse.skipped ?? [];
    track("roster_copied", { changes: copyResponse.created });
    if (skippedShifts.length > 0) {
      setCopyOutcome(copyResponse);
      return;
    }
    if (copyResponse.created === 0) {
      NotifySuccess("Nothing to copy · every slot already has a guard");
    } else {
      NotifySuccess(
        `${plural(copyResponse.created, "shift")} copied · not published yet`,
      );
    }
    onClose();
  }

  if (copyOutcome) {
    const skippedShifts = copyOutcome.skipped ?? [];
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          copyOutcome.created === 0
            ? "No shifts copied"
            : `${plural(copyOutcome.created, "shift")} copied · not published yet`
        }
        description={`${plural(skippedShifts.length, "shift")} from ${lastWeekLabel} ${skippedShifts.length === 1 ? "was" : "were"} not copied.`}
        dimensions="lg"
        footer={
          <Button variant="primary" dimension="md" onClick={onClose}>
            Done
          </Button>
        }
      >
        <ul className="divide-y divide-line-soft">
          {skippedShifts.map((skippedShift) => (
            <li
              key={`${skippedShift.sourceShiftId}-${skippedShift.date}`}
              className="py-2.5 text-base text-content"
            >
              {copySkippedText(skippedShift)}
            </li>
          ))}
        </ul>
      </Modal>
    );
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
