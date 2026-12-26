/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html): the emergency banner. */
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { markIncidentSeenApi } from "@/api/incidents";
import type { ActiveEmergencyAlert } from "@/api/interfaces/overview";
import { useRequest } from "@/components/hooks/use-request";
import Button from "@/components/ui/button";
import { formatTime } from "@/utils/functions/format";
import { joinWithAnd } from "@/utils/functions/people";
import { track } from "@/utils/functions/track";

interface EmergencyBannerProps {
  emergency: ActiveEmergencyAlert;
}

/**
 * The open emergency alert, above everything else on the overview: a
 * pulsing red dot, where it was raised, by whom and when, and whether
 * anyone has seen it. "Respond" records that the signed-in user has seen
 * the alert and opens its incident; the incident opens even when that
 * record could not be written, because reaching it matters more.
 */
const EmergencyBanner = ({ emergency }: EmergencyBannerProps) => {
  const navigate = useNavigate();
  const seenRequest = useRequest(markIncidentSeenApi);
  /** When the banner first showed in this mount, for `secondsToRespond`. */
  const shownAt = useRef(Date.now());

  useEffect(() => {
    shownAt.current = Date.now();
    track("sos_banner_shown");
  }, []);

  async function respond() {
    track("sos_banner_responded", {
      secondsToRespond: Math.floor((Date.now() - shownAt.current) / 1000),
    });
    await seenRequest.makeRequest(emergency.incidentId);
    navigate(`/incidents/${encodeURIComponent(emergency.incidentId)}`);
  }

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-danger-strong/25 bg-white px-4 py-3 text-base text-content"
    >
      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-pill bg-danger-strong opacity-60 motion-reduce:hidden" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-pill bg-danger-strong" />
      </span>
      <p className="min-w-0 flex-1">
        <strong className="font-semibold">
          Emergency alert at {emergency.gateName}
        </strong>
        <span className="text-content-secondary">
          {" "}
          · raised by {emergency.raisedByFirstName} at{" "}
          {formatTime(emergency.raisedAt)} ·{" "}
          {emergency.seenBy.length === 0
            ? "not yet acknowledged"
            : `seen by ${joinWithAnd(emergency.seenBy)}`}
        </span>
      </p>
      <Button
        variant="danger"
        dimension="sm"
        className="rounded-pill px-3.5"
        isLoading={seenRequest.isLoading}
        onClick={() => void respond()}
      >
        Respond
      </Button>
    </div>
  );
};

export default EmergencyBanner;
