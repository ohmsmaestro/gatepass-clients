/** 199 · Settings — Estate & gates (WebSettings.dc.html): the "Gates" table. */
import { PlusIcon } from "@heroicons/react/20/solid";
import { Link } from "react-router-dom";
import type { ApiError } from "@/api/client/request";
import type { Gate, GateTraffic } from "@/api/interfaces/settings";
import Button from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TextButton } from "@/components/ui/text-link";

const TRAFFIC_LABELS: Record<GateTraffic, string> = {
  VEHICLES_AND_PEOPLE: "Vehicles and people",
  VEHICLES: "Vehicles",
  PEOPLE_ONLY: "People only",
};

interface GatesTableProps {
  gates: Gate[] | undefined;
  error: ApiError | null;
  onRetry: () => void;
  /** Estate managers add and edit gates; other roles only read the list. */
  canEdit: boolean;
  /** The phone badge links to Guards & gates for roles that can open it. */
  canOpenGuards: boolean;
  onAddGate: () => void;
  onEditGate: (gate: Gate) => void;
}

/**
 * Gate · For · Open · Phone · Edit. The phone column is read-only here:
 * enrolment lives on Guards & gates.
 */
const GatesTable = ({
  gates,
  error,
  onRetry,
  canEdit,
  canOpenGuards,
  onAddGate,
  onEditGate,
}: GatesTableProps) => {
  if (!gates) {
    return error ? (
      <ErrorState message="We couldn’t load the gates." onRetry={onRetry} />
    ) : (
      <SkeletonRows rows={3} label="Loading the gates" />
    );
  }

  const activeGates = gates.filter((gate) => gate.status === "ACTIVE");
  const addGateButton = canEdit ? (
    <Button
      variant="outline"
      dimension="md"
      onClick={onAddGate}
      leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
    >
      Add a gate
    </Button>
  ) : null;

  if (activeGates.length === 0) {
    return (
      <div className="rounded-md border border-line">
        <EmptyState
          title="No gates yet"
          description={
            canEdit
              ? "Add your first gate, then enrol a phone for it on Guards & gates."
              : "An estate manager hasn’t added a gate yet."
          }
          action={addGateButton}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-md border border-line">
        <Table>
          <caption className="sr-only">Gates of this estate</caption>
          <TableHead>
            <tr>
              <TableHeadItem first>Gate</TableHeadItem>
              <TableHeadItem>For</TableHeadItem>
              <TableHeadItem>Open</TableHeadItem>
              <TableHeadItem last={!canEdit} alignment="left">
                Phone
              </TableHeadItem>
              {canEdit ? (
                <TableHeadItem last>
                  <span className="sr-only">Actions</span>
                </TableHeadItem>
              ) : null}
            </tr>
          </TableHead>
          <TableBody>
            {activeGates.map((gate) => {
              const phoneBadge = gate.device ? (
                <StatusBadge
                  status="GATE_PHONE"
                  tone="neutral"
                  label={gate.device.model}
                />
              ) : (
                <StatusBadge
                  status="NO_GATE_PHONE"
                  tone="warning"
                  label="No phone"
                />
              );
              return (
                <TableRow key={gate.id}>
                  <TableCell first>
                    <span className="font-semibold text-content">
                      {gate.name}
                    </span>
                    {gate.descriptor ? (
                      <span className="font-normal text-content-secondary">
                        {" "}
                        · {gate.descriptor}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>{TRAFFIC_LABELS[gate.traffic]}</TableCell>
                  <TableCell>{gate.openHours}</TableCell>
                  <TableCell last={!canEdit} alignment="left">
                    {canOpenGuards ? (
                      <Link
                        to="/guards"
                        aria-label={
                          gate.device
                            ? `${gate.device.model}, phone of ${gate.name}: open Guards & gates`
                            : `${gate.name} has no phone: open Guards & gates`
                        }
                        className="rounded-pill focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
                      >
                        {phoneBadge}
                      </Link>
                    ) : (
                      phoneBadge
                    )}
                  </TableCell>
                  {canEdit ? (
                    <TableCell last>
                      <TextButton
                        aria-label={`Edit ${gate.name}`}
                        onClick={() => onEditGate(gate)}
                      >
                        Edit
                      </TextButton>
                    </TableCell>
                  ) : null}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      {addGateButton}
    </div>
  );
};

export default GatesTable;
