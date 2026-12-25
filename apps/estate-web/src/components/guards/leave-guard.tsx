/** not designed: "Leave without saving?" for a dirty settings tab (estate PRD 6.13). */
import { useEffect } from "react";
import { useBlocker } from "react-router-dom";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

interface LeaveGuardProps {
  /** The form holds values that were typed but not saved. */
  isDirty: boolean;
}

/**
 * Guards a form with unsaved values three ways: leaving the page inside
 * the console asks "Leave without saving?" (Stay / Leave); closing or
 * reloading the tab asks through the browser; and an expired session warns
 * before it leaves (`useUnsavedChanges`). Opening an overlay of the same
 * page (a query parameter) is not leaving.
 */
const LeaveGuard = ({ isDirty }: LeaveGuardProps) => {
  useUnsavedChanges(isDirty);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!isDirty) {
      return undefined;
    }
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [isDirty]);

  const isBlocked = blocker.state === "blocked";

  return (
    <Modal
      isOpen={isBlocked}
      onClose={() => blocker.reset?.()}
      title="Leave without saving?"
      description="The changes you made on this page will be lost."
      dimensions="md"
      footer={
        <>
          <Button
            variant="outline"
            dimension="md"
            onClick={() => blocker.reset?.()}
          >
            Stay
          </Button>
          <Button
            variant="danger"
            dimension="md"
            onClick={() => blocker.proceed?.()}
          >
            Leave
          </Button>
        </>
      }
    />
  );
};

export default LeaveGuard;
