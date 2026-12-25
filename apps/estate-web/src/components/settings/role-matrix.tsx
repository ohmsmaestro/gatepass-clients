/** 201 · Settings — Team & roles (WebTeam.dc.html): "What each role can do". */
import { CheckIcon } from "@heroicons/react/20/solid";
import classNames from "classnames";
import type { RoleDefinition, TeamArea } from "@/api/interfaces/team";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";

/** The five permission areas, in the design's column order. */
const AREA_COLUMNS: { area: TeamArea; label: string }[] = [
  { area: "GATES", label: "Gates & incidents" },
  { area: "GUARDS", label: "Guards & roster" },
  { area: "PEOPLE", label: "People & units" },
  { area: "MONEY", label: "Money" },
  { area: "SETTINGS", label: "Settings & team" },
];

interface AreaMarkProps {
  isAllowed: boolean;
  /** The estate manager's row: everything, and it cannot be reduced. */
  isLocked: boolean;
}

/** The design's checkbox, drawn as a read-only mark with a text alternative. */
const AreaMark = ({ isAllowed, isLocked }: AreaMarkProps) => (
  <span
    className={classNames(
      "inline-flex h-4 w-4 items-center justify-center rounded-xs border align-middle",
      isAllowed
        ? isLocked
          ? "border-primary-300 bg-primary-300 text-white"
          : "border-primary-500 bg-primary-500 text-white"
        : "border-line-dashed bg-white",
    )}
  >
    {isAllowed ? (
      <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
    ) : null}
    <span className="sr-only">{isAllowed ? "Yes" : "No"}</span>
  </span>
);

interface RoleMatrixProps {
  roleDefinitions: RoleDefinition[];
}

/** The fixed role → area matrix from the platform; read-only in v1. */
const RoleMatrix = ({ roleDefinitions }: RoleMatrixProps) => (
  <Table>
    <caption className="sr-only">What each role can do</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Role</TableHeadItem>
        {AREA_COLUMNS.map((areaColumn) => (
          <TableHeadItem key={areaColumn.area} alignment="center">
            {areaColumn.label}
          </TableHeadItem>
        ))}
      </tr>
    </TableHead>
    <TableBody>
      {roleDefinitions.map((roleDefinition) => (
        <TableRow key={roleDefinition.role}>
          <TableCell first className="font-semibold">
            {roleDefinition.label}
          </TableCell>
          {AREA_COLUMNS.map((areaColumn) => (
            <TableCell key={areaColumn.area} alignment="center">
              <AreaMark
                isAllowed={roleDefinition.areas.includes(areaColumn.area)}
                isLocked={roleDefinition.role === "ESTATE_MANAGER"}
              />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default RoleMatrix;
