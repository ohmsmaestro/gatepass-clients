/** 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html): "Passes this month". */
import type { ResidentPassCounts } from "@/api/interfaces/residents";
import { eventTileLabel } from "@/utils/functions/residents";

interface PassTilesProps {
  passCounts: ResidentPassCounts;
}

/**
 * Four figures of the household's month at the gate: "Guest passes",
 * "Event · 25 guests", "Deliveries" and "Walk-ins refused". A household
 * with nothing yet reads 0 in every tile.
 */
const PassTiles = ({ passCounts }: PassTilesProps) => {
  const tiles = [
    { label: "Guest passes", figure: passCounts.guest },
    {
      label: eventTileLabel(passCounts.events, passCounts.eventGuests),
      figure: passCounts.events,
    },
    { label: "Deliveries", figure: passCounts.deliveries },
    { label: "Walk-ins refused", figure: passCounts.walkInsRefused },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="flex flex-col-reverse rounded-md bg-paper-side px-3.5 py-3"
        >
          <dt className="mt-0.5 text-sm text-content-secondary">
            {tile.label}
          </dt>
          <dd className="font-figure text-title font-semibold tabular-nums tracking-tight text-content">
            {tile.figure}
          </dd>
        </div>
      ))}
    </dl>
  );
};

export default PassTiles;
