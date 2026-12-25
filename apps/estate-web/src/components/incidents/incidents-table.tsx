/** 168 · Incidents (WebIncidents.dc.html): the incidents table. */
import classNames from "classnames";
import { useNavigate } from "react-router-dom";
import type { IncidentRow } from "@/api/interfaces/incidents";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { RecordLink } from "@/components/ui/text-link";
import {
  incidentCategoryBadge,
  incidentRaisedText,
  incidentStatusBadge,
  incidentTagTone,
} from "@/utils/functions/incidents";
import { toneClasses } from "@/utils/functions/status";
import { shortPersonName } from "@/utils/functions/watchlist";

/** The headings, also drawn by the table's skeleton. */
export const INCIDENT_COLUMN_HEADINGS = [
  "ID",
  "Incident",
  "Raised",
  "Type",
  "Owner",
  "Status",
];

interface IncidentsTableProps {
  incidentRows: IncidentRow[];
  /** The open emergency alert's row is highlighted, as the artboard draws it. */
  highlightedIncidentId: string | null;
}

/**
 * ID · Incident · Raised · Type · Owner · Status. The incident cell is a
 * round tag (SOS, ID, OV…), the title and a context line. The title is
 * the link and the whole row opens the incident.
 */
const IncidentsTable = ({
  incidentRows,
  highlightedIncidentId,
}: IncidentsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Incidents of this estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>ID</TableHeadItem>
          <TableHeadItem>Incident</TableHeadItem>
          <TableHeadItem>Raised</TableHeadItem>
          <TableHeadItem>Type</TableHeadItem>
          <TableHeadItem>Owner</TableHeadItem>
          <TableHeadItem className="pr-5">Status</TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {incidentRows.map((incidentRow) => {
          const incidentPath = `/incidents/${encodeURIComponent(incidentRow.id)}`;
          const category = incidentCategoryBadge(incidentRow.category);
          const status = incidentStatusBadge(
            incidentRow.status,
            incidentRow.category,
          );
          const ownerName = incidentRow.owner?.name ?? "";
          return (
            <TableRow
              key={incidentRow.id}
              isSelected={incidentRow.id === highlightedIncidentId}
              onClick={() => navigate(incidentPath)}
            >
              <TableCell first className="font-figure tabular-nums">
                {incidentRow.reference}
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={classNames(
                      "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-pill text-[10px] font-semibold",
                      toneClasses(incidentTagTone(incidentRow)),
                    )}
                  >
                    {incidentRow.tag}
                  </span>
                  <span className="min-w-0">
                    <RecordLink
                      to={incidentPath}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {incidentRow.title}
                    </RecordLink>
                    <span className="block text-sm font-normal text-content-secondary">
                      {incidentRow.context}
                    </span>
                  </span>
                </span>
              </TableCell>
              <TableCell className="font-figure tabular-nums">
                {incidentRaisedText(incidentRow.raisedAt)}
              </TableCell>
              <TableCell>
                <StatusBadge
                  status={incidentRow.category}
                  tone={category.tone}
                  label={category.label}
                />
              </TableCell>
              <TableCell>
                {ownerName ? (
                  shortPersonName(ownerName)
                ) : (
                  <span className="text-content-muted">Unassigned</span>
                )}
              </TableCell>
              <TableCell className="pr-5">
                <StatusBadge
                  status={incidentRow.status}
                  tone={status.tone}
                  label={status.label}
                  hasDot={status.hasDot}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default IncidentsTable;
