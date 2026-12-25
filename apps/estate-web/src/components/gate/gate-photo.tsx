/** 165 · Gate activity — visit detail (WebVisitDetail.dc.html): the gate photo. */
import { CameraIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import type { VisitDetail } from "@/api/interfaces/gate";
import { formatDayAndMonth, formatTime } from "@/utils/functions/format";

interface GatePhotoProps {
  photo: VisitDetail["photo"];
  /** When the visitor was checked in, which is when the photo was taken. */
  takenAt: string;
  /**
   * The signed link has run out: the drawer reads the visit again for a
   * fresh one. Asked for once per photo.
   */
  onLinkExpired: () => void;
}

/** The striped stand-in of the artboard, shown where there is no image. */
const STRIPED_BLOCK_CLASSES =
  "flex h-[150px] items-center justify-center rounded-md bg-paper bg-[repeating-linear-gradient(135deg,transparent_0_10px,rgb(0_0_0/0.04)_10px_20px)] text-content-muted";

/**
 * The photo the guard took at the gate, with who took it, when, and the
 * day it is deleted. A visit whose photo has been deleted (or that never
 * had one) shows a stand-in that says so; a photo that cannot be drawn
 * shows the stand-in with its caption.
 */
const GatePhoto = ({ photo, takenAt, onLinkExpired }: GatePhotoProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!photo) {
    return (
      <div className={STRIPED_BLOCK_CLASSES}>
        <p className="flex items-center gap-2 text-sm">
          <CameraIcon className="h-4 w-4" aria-hidden="true" />
          Gate photo deleted after 30 days
        </p>
      </div>
    );
  }

  const canDrawImage = photo.url !== "" && photo.url !== failedUrl;

  return (
    <figure>
      {canDrawImage ? (
        <img
          src={photo.url}
          alt={`Gate photo taken by ${photo.takenBy}`}
          className="h-[150px] w-full rounded-md object-cover"
          onError={() => {
            // A second failure of the same link is not retried.
            if (failedUrl === null) {
              onLinkExpired();
            }
            setFailedUrl(photo.url);
          }}
        />
      ) : (
        <div className={STRIPED_BLOCK_CLASSES} aria-hidden="true">
          <CameraIcon className="h-6 w-6" />
        </div>
      )}
      <figcaption className="mt-2">
        <p className="text-sm font-medium text-content">
          Gate photo · taken by {photo.takenBy} at {formatTime(takenAt)}
        </p>
        <p className="text-sm text-content-muted">
          Deleted automatically on{" "}
          {formatDayAndMonth(`${photo.deleteOn}T12:00:00+01:00`)}
        </p>
      </figcaption>
    </figure>
  );
};

export default GatePhoto;
