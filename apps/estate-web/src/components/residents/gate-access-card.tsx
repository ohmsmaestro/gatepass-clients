/** 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html): the "Gate access" card. */
import { PauseIcon, PlayIcon } from "@heroicons/react/20/solid";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";

interface GateAccessCardProps {
  isPaused: boolean;
  onPause: () => void;
  onResume: () => void;
}

/**
 * The estate's one lever over a household: pausing its gate access, and
 * resuming it (the paused state is not designed; estate PRD 6.10).
 */
const GateAccessCard = ({
  isPaused,
  onPause,
  onResume,
}: GateAccessCardProps) => (
  <Card>
    <CardHeader title="Gate access" />
    <p className="-mt-1.5 text-base text-content-secondary">
      {isPaused
        ? "Passes and staff entry are paused. The household can still come home."
        : "Pausing stops new passes and staff entry for this household. Guards see “Access paused” at the gate."}
    </p>
    {isPaused ? (
      <Button
        variant="primary"
        dimension="md"
        className="mt-3.5"
        onClick={onResume}
        leftSlot={() => <PlayIcon className="h-4 w-4" aria-hidden="true" />}
      >
        Resume access
      </Button>
    ) : (
      <Button
        variant="outline"
        dimension="md"
        // The design's outlined button with red text.
        className="mt-3.5 !text-danger-fg"
        onClick={onPause}
        leftSlot={() => <PauseIcon className="h-4 w-4" aria-hidden="true" />}
      >
        Pause gate access
      </Button>
    )}
  </Card>
);

export default GateAccessCard;
