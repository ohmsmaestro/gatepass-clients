/** 169 · Gate 1 — incident detail (WebIncidentDetail.dc.html): the gate photo. */
import { CameraIcon } from "@heroicons/react/24/outline";
import { useState } from "react";

interface IncidentPhotoProps {
  /** A signed link; empty when there is a photo but no image to draw. */
  photoUrl: string;
}

/** The striped stand-in of the artboard, shown where there is no image. */
const STRIPED_BLOCK_CLASSES =
  "flex h-[150px] items-center justify-center rounded-md bg-paper bg-[repeating-linear-gradient(135deg,transparent_0_10px,rgb(0_0_0/0.04)_10px_20px)] text-content-muted";

/**
 * The photo taken at the gate for the visit the incident is about. A
 * photo that cannot be drawn (the link ran out) shows the stand-in.
 */
const IncidentPhoto = ({ photoUrl }: IncidentPhotoProps) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const canDrawImage = photoUrl !== "" && photoUrl !== failedUrl;

  return canDrawImage ? (
    <img
      src={photoUrl}
      alt="Photo taken at the gate"
      className="h-[150px] w-full rounded-md object-cover"
      onError={() => setFailedUrl(photoUrl)}
    />
  ) : (
    <div className={STRIPED_BLOCK_CLASSES}>
      <CameraIcon className="h-6 w-6" aria-hidden="true" />
      <span className="sr-only">The gate photo can’t be shown</span>
    </div>
  );
};

export default IncidentPhoto;
