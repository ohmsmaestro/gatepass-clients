/** not designed: the Gate log, Shifts and Incidents tabs of 173 · guard detail (WebGuardDetail.dc.html) (estate PRD 6.6). */
import { useNavigate } from "react-router-dom";
import type { GateActivityRow } from "@/api/interfaces/gate";
import type { GuardIncidentRow, GuardShiftRow } from "@/api/interfaces/guards";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { RecordLink, TextLink } from "@/components/ui/text-link";
import { formatDateTime } from "@/utils/functions/format";
import { formatDayAndDate } from "@gatepass/core";
import { shiftHoursLabel, shiftStateBadge } from "@/utils/functions/guards";
import type { StatusTone } from "@/utils/functions/status";
import GuardLogTable from "./guard-log-table";

/** The tabs show the first rows only; the full tables are their own pages. */
const SHOWN_ROW_COUNT = 25;

interface GateLogPanelProps {
  guardId: string;
  gateActivityRows: GateActivityRow[];
}

export const GateLogPanel = ({
  guardId,
  gateActivityRows,
}: GateLogPanelProps) => (
  <Card isPadded={false}>
    <div className="px-5 pt-5">
      <CardHeader
        title="Gate log"
        subtitle="What this guard logged, newest first"
        action={
          <TextLink
            to={`/gate-activity?guardId=${encodeURIComponent(guardId)}`}
            className="text-base"
          >
            Open in Gate activity
          </TextLink>
        }
      />
    </div>
    {gateActivityRows.length === 0 ? (
      <EmptyState title="No entries logged today" />
    ) : (
      <GuardLogTable
        gateActivityRows={gateActivityRows.slice(0, SHOWN_ROW_COUNT)}
      />
    )}
  </Card>
);

interface ShiftsPanelProps {
  shifts: GuardShiftRow[];
}

export const ShiftsPanel = ({ shifts }: ShiftsPanelProps) => (
  <Card isPadded={false}>
    <div className="px-5 pt-5">
      <CardHeader
        title="Shifts"
        subtitle="Shifts are set in the Shift roster"
        action={
          <TextLink to="/roster" className="text-base">
            Open the roster
          </TextLink>
        }
      />
    </div>
    {shifts.length === 0 ? (
      <EmptyState title="No shifts this week" />
    ) : (
      <Table>
        <caption className="sr-only">This guard’s shifts</caption>
        <TableHead>
          <tr>
            <TableHeadItem first>Date</TableHeadItem>
            <TableHeadItem>Gate</TableHeadItem>
            <TableHeadItem>Shift</TableHeadItem>
            <TableHeadItem className="pr-5">State</TableHeadItem>
          </tr>
        </TableHead>
        <TableBody>
          {shifts.slice(0, SHOWN_ROW_COUNT).map((shift) => {
            const badge = shiftStateBadge(shift.state);
            return (
              <TableRow key={shift.shiftId}>
                <TableCell first>
                  {formatDayAndDate(`${shift.date}T12:00:00+01:00`)}
                </TableCell>
                <TableCell>{shift.gateName}</TableCell>
                <TableCell>
                  {shift.template} · {shiftHoursLabel(shift)}
                </TableCell>
                <TableCell className="pr-5">
                  <StatusBadge
                    status={shift.state}
                    tone={badge.tone}
                    label={badge.label}
                    hasDot={badge.hasDot}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    )}
  </Card>
);

const INCIDENT_TONES: Record<GuardIncidentRow["status"], StatusTone> = {
  OPEN: "danger",
  WATCHING: "warning",
  CLOSED: "neutral",
  CANCELLED: "neutral",
};

interface IncidentsPanelProps {
  incidents: GuardIncidentRow[];
}

export const IncidentsPanel = ({ incidents }: IncidentsPanelProps) => {
  const navigate = useNavigate();

  return (
    <Card isPadded={false}>
      <div className="px-5 pt-5">
        <CardHeader
          title="Incidents"
          subtitle="Incidents this guard raised"
          action={
            <TextLink to="/incidents" className="text-base">
              Open Incidents
            </TextLink>
          }
        />
      </div>
      {incidents.length === 0 ? (
        <EmptyState title="No incidents raised" />
      ) : (
        <Table>
          <caption className="sr-only">Incidents this guard raised</caption>
          <TableHead>
            <tr>
              <TableHeadItem first>Incident</TableHeadItem>
              <TableHeadItem>Raised</TableHeadItem>
              <TableHeadItem>Owner</TableHeadItem>
              <TableHeadItem className="pr-5">Status</TableHeadItem>
            </tr>
          </TableHead>
          <TableBody>
            {incidents.slice(0, SHOWN_ROW_COUNT).map((incident) => {
              const incidentPath = `/incidents/${incident.id}`;
              return (
                <TableRow
                  key={incident.id}
                  onClick={() => navigate(incidentPath)}
                >
                  <TableCell first>
                    <RecordLink
                      to={incidentPath}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {incident.title}
                    </RecordLink>
                    <span className="block font-figure text-sm font-normal text-content-secondary">
                      {incident.reference} · {incident.context}
                    </span>
                  </TableCell>
                  <TableCell>{formatDateTime(incident.raisedAt)}</TableCell>
                  <TableCell>{incident.owner.name}</TableCell>
                  <TableCell className="pr-5">
                    <StatusBadge
                      status={incident.status}
                      tone={INCIDENT_TONES[incident.status]}
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </Card>
  );
};
