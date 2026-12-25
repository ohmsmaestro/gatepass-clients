/** 182 · House 12 — unit detail (WebUnitDetail.dc.html): "Visits this month". */
import type { ApiError } from "@/api/client/request";
import type { GateActivityRow, VisitCategory } from "@/api/interfaces/units";
import { Card, CardHeader } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TextLink } from "@/components/ui/text-link";
import {
  formatDayAndMonth,
  formatTime,
  lagosDayKey,
} from "@/utils/functions/format";

const COLUMN_HEADINGS = ["When", "Visitor", "Pass", "Gate"];

/** The design's one-word pass names. */
const PASS_LABELS: Record<VisitCategory, string> = {
  GUEST: "Guest",
  DELIVERY: "Delivery",
  STAFF: "Staff",
  EVENT_GUEST: "Event",
  WALK_IN: "Walk-in",
};

/** "Today 2:14 pm" for today, "23 Dec" for an earlier day. */
function visitTimeLabel(visitTime: string): string {
  return lagosDayKey(visitTime) === lagosDayKey(new Date())
    ? `Today ${formatTime(visitTime)}`
    : formatDayAndMonth(visitTime);
}

interface UnitVisitsCardProps {
  unitId: string;
  /** The newest visits of the month; `undefined` while they load. */
  visits: GateActivityRow[] | undefined;
  error: ApiError | null;
  onRetry: () => void;
}

/**
 * When · Visitor · Pass · Gate: the unit's newest gate-log rows this
 * month, with "Gate log" opening the full log for the unit.
 */
const UnitVisitsCard = ({
  unitId,
  visits,
  error,
  onRetry,
}: UnitVisitsCardProps) => (
  <Card isPadded={false}>
    <div className="px-5 pt-5">
      <CardHeader
        title="Visits this month"
        action={
          <TextLink
            to={`/gate-activity?unitId=${encodeURIComponent(unitId)}`}
            className="text-base"
          >
            Gate log
          </TextLink>
        }
      />
    </div>
    {visits === undefined ? (
      error ? (
        <ErrorState
          message="We couldn’t load the visits."
          onRetry={onRetry}
          traceId={error.traceId}
        />
      ) : (
        <TableSkeleton
          columns={COLUMN_HEADINGS}
          rows={4}
          label="Loading the visits"
        />
      )
    ) : visits.length === 0 ? (
      <p className="px-5 pb-5 text-base text-content-secondary">
        No visits to this unit yet this month.
      </p>
    ) : (
      <Table>
        <caption className="sr-only">
          Visits to this unit this month, newest first
        </caption>
        <TableHead>
          <tr>
            <TableHeadItem first>When</TableHeadItem>
            <TableHeadItem>Visitor</TableHeadItem>
            <TableHeadItem>Pass</TableHeadItem>
            <TableHeadItem className="pr-5">Gate</TableHeadItem>
          </tr>
        </TableHead>
        <TableBody>
          {visits.map((visit, visitNumber) => (
            <TableRow
              key={visit.visitId ?? visit.eventId ?? `visit-${visitNumber}`}
            >
              <TableCell first className="font-normal text-content-secondary">
                {visitTimeLabel(visit.time)}
              </TableCell>
              <TableCell className="font-medium text-content">
                {visit.visitor}
              </TableCell>
              <TableCell>{PASS_LABELS[visit.category]}</TableCell>
              <TableCell className="pr-5">{visit.gate}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )}
  </Card>
);

export default UnitVisitsCard;
