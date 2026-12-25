/** not designed: unpin a sent announcement or cancel a scheduled one, opened from 196 · Announcements (WebAnnouncements.dc.html) */
import type { Announcement } from "@/api/interfaces/announcements";
import {
  cancelAnnouncementApi,
  unpinAnnouncementApi,
} from "@/api/announcements";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";

export type AnnouncementAction = "unpin" | "cancel";

interface AnnouncementActionDialogProps {
  /** What is being confirmed; `null` while the dialog is closed. */
  action: AnnouncementAction | null;
  announcement: Announcement | null;
  onClose: () => void;
  /** Done, or already done by someone else: the list is read again. */
  onChanged: () => void;
}

const DIALOG_COPY: Record<
  AnnouncementAction,
  { title: string; description: string; keep: string; confirm: string }
> = {
  unpin: {
    title: "Unpin this announcement?",
    description:
      "It leaves the top of the app for everyone it went to. It stays in their notices and in Sent.",
    keep: "Keep pinned",
    confirm: "Unpin",
  },
  cancel: {
    title: "Cancel this scheduled announcement?",
    description: "It will not be sent. You can write it again at any time.",
    keep: "Keep scheduled",
    confirm: "Cancel announcement",
  },
};

/**
 * Confirms the two things that can be done to an announcement after it is
 * written: taking a sent one off the top of the apps, and stopping a
 * scheduled one before it goes out. A sent announcement is never edited
 * or deleted.
 */
const AnnouncementActionDialog = ({
  action,
  announcement,
  onClose,
  onChanged,
}: AnnouncementActionDialogProps) => {
  const unpinRequest = useRequest(unpinAnnouncementApi);
  const cancelRequest = useRequest(cancelAnnouncementApi);
  // The words stay while the dialog fades out.
  const dialogCopy = DIALOG_COPY[action ?? "unpin"];

  async function confirmAction() {
    if (!announcement || !action) {
      return;
    }
    const [, error] =
      action === "unpin"
        ? await unpinRequest.makeRequest({
            announcementId: announcement.id,
            version: announcement.version,
          })
        : await cancelRequest.makeRequest(announcement.id);
    if (error) {
      if (error.code === "ANNOUNCEMENT_ALREADY_SENT") {
        NotifyError("This announcement has already been sent.");
        onChanged();
        return;
      }
      if (isStaleVersionError(error) || error.status === 404) {
        NotifyError("Someone else changed this announcement. Check the list.");
        onChanged();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    NotifySuccess(
      action === "unpin" ? "Announcement unpinned" : "Announcement cancelled",
    );
    onChanged();
  }

  return (
    <Modal
      isOpen={action !== null && announcement !== null}
      onClose={onClose}
      title={dialogCopy.title}
      description={dialogCopy.description}
      dimensions="md"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            {dialogCopy.keep}
          </Button>
          <Button
            variant={action === "cancel" ? "danger" : "primary"}
            dimension="md"
            isLoading={unpinRequest.isLoading || cancelRequest.isLoading}
            onClick={confirmAction}
          >
            {dialogCopy.confirm}
          </Button>
        </>
      }
    />
  );
};

export default AnnouncementActionDialog;
