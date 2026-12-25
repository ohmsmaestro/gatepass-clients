/** not designed: "View changes" on 180 · Shift roster — published (WebShiftsPublished.dc.html) (estate PRD 6.7). */
import { plural } from "@gatepass/core";
import type { RosterChange } from "@/api/interfaces/roster";
import { getRosterPublicationApi } from "@/api/roster";
import { useFetcher } from "@/components/hooks/use-fetcher";
import Button from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Modal } from "@/components/ui/modal";
import { SkeletonRows } from "@/components/ui/skeleton";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { rosterChangeText } from "@/utils/functions/roster";

/** What the page keeps of a publish it has just made. */
export interface PublishedChanges {
  publicationId: string;
  guardsNotified: number;
  changes: RosterChange[];
}

interface PublishChangesModalProps {
  isOpen: boolean;
  /** The publish just made, held in memory; `null` after a reload. */
  publishedChanges: PublishedChanges | null;
  /** The week's last publication, read when nothing is in memory. */
  lastPublicationId: string | null;
  onClose: () => void;
}

/**
 * `/roster?modal=changes`: what the last publish of the week changed, a
 * line per shift ("Walk gate · Thu 24 Dec · Evening: unassigned → Chika").
 * Straight after publishing the list is the publish response; opened from
 * a link it is read from the week's last publication.
 */
const PublishChangesModal = ({
  isOpen,
  publishedChanges,
  lastPublicationId,
  onClose,
}: PublishChangesModalProps) => {
  const publicationRequest = useFetcher(
    getRosterPublicationApi,
    {
      publicationId:
        isOpen && publishedChanges === null ? (lastPublicationId ?? "") : "",
    },
    ["publicationId"],
  );
  const publication =
    publishedChanges ??
    (publicationRequest.error ? null : (publicationRequest.response ?? null));
  const { error } = publicationRequest;
  const hasNothingToRead = publishedChanges === null && !lastPublicationId;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Changes published"
      description={
        publication
          ? `${plural(publication.changes.length, "change")} · ${plural(publication.guardsNotified, "guard")} notified by text`
          : undefined
      }
      dimensions="lg"
      footer={
        <Button variant="primary" dimension="md" onClick={onClose}>
          Done
        </Button>
      }
    >
      {publication ? (
        publication.changes.length === 0 ? (
          <EmptyState title="This publish changed no shifts" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {publication.changes.map((rosterChange) => (
              <li
                key={rosterChange.shiftId}
                className="py-2.5 text-base text-content"
              >
                {rosterChangeText(rosterChange)}
              </li>
            ))}
          </ul>
        )
      ) : hasNothingToRead || error?.status === 404 ? (
        <EmptyState
          title="No published changes to show"
          description="Changes appear here after you publish this week’s roster."
        />
      ) : error ? (
        <ErrorState
          message={
            isAccessDeniedError(error)
              ? NO_PERMISSION_MESSAGE
              : "We couldn’t load the published changes."
          }
          onRetry={() => void publicationRequest.makeRequest()}
          traceId={error.traceId}
        />
      ) : (
        <SkeletonRows rows={3} label="Loading the published changes" />
      )}
    </Modal>
  );
};

export default PublishChangesModal;
