/** not designed (estate PRD 6.10): the paused state of 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html) */
import { PauseCircleIcon } from "@heroicons/react/24/outline";
import type { AccessSuspension } from "@/api/interfaces/residents";
import { Banner } from "@/components/ui/banner";
import { pausedSinceText } from "@/utils/functions/residents";

interface PausedBannerProps {
  suspension: AccessSuspension;
}

/**
 * "Gate access paused since 24 Dec · Estate rules breach · until you lift
 * it", with the note the tenant received under it.
 */
const PausedBanner = ({ suspension }: PausedBannerProps) => (
  <Banner tone="danger" icon={PauseCircleIcon}>
    <p className="font-semibold">{pausedSinceText(suspension)}</p>
    {suspension.note ? (
      <p className="mt-0.5 text-content-secondary">{suspension.note}</p>
    ) : null}
  </Banner>
);

export default PausedBanner;
