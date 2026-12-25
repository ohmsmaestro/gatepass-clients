/** 178 · Shift roster (WebShifts.dc.html): the week grid. */
import { firstNameOf, formatWeekday, parseDayKey } from "@gatepass/core";
import classNames from "classnames";
import type { KeyboardEvent } from "react";
import type { RosterSlot } from "@/api/interfaces/roster";
import {
  type RosterRow,
  isSlotAssignable,
  isSlotChangeable,
  noonOf,
  slotKindOf,
  slotStateLabel,
  toneTileClasses,
} from "@/utils/functions/roster";

interface RosterGridProps {
  rosterRows: RosterRow[];
  /** Monday to Sunday of the shown week, as day keys. */
  weekDays: string[];
  today: string;
  /** The slot the assign drawer is open for: outlined green. */
  selectedShiftId: string | null;
  /** "+ Assign" on an empty slot, or a planned shift to change. */
  onOpenSlot: (shiftId: string) => void;
}

const TILE_CLASSES =
  "flex h-[50px] w-full flex-col justify-center rounded px-2.5 text-left";
const TILE_BUTTON_CLASSES =
  "transition ease-gp duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-1";
const SELECTED_CLASSES = "border-2 border-primary-500 bg-primary-50";
/** Diagonal hatching of a gate that is closed that day. */
const HATCHED_CLASSES =
  "bg-paper bg-[repeating-linear-gradient(135deg,theme(colors.line.dashed)_0,theme(colors.line.dashed)_1px,transparent_1px,transparent_7px)]";

const ARROW_STEPS: Record<string, [rowStep: number, columnStep: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function slotDescription(
  rosterRow: RosterRow,
  dayLabel: string,
  slotText: string,
): string {
  return `${rosterRow.gateName}, ${rosterRow.template}, ${dayLabel}: ${slotText}`;
}

/**
 * Gate and shift pattern down the side, the seven days across. A tile is
 * a guard's first name and "Planned" or "Signed in"; an empty slot reads
 * "+ Assign" and a day the gate is shut reads "Gate closed". Empty slots
 * and planned shifts are buttons; the arrow keys move between them and
 * Enter opens the drawer.
 */
const RosterGrid = ({
  rosterRows,
  weekDays,
  today,
  selectedShiftId,
  onOpenSlot,
}: RosterGridProps) => {
  function moveFocus(keyboardEvent: KeyboardEvent<HTMLTableElement>) {
    const arrowStep = ARROW_STEPS[keyboardEvent.key];
    const focusedCell =
      keyboardEvent.target instanceof HTMLElement
        ? keyboardEvent.target.closest<HTMLElement>("[data-roster-cell]")
        : null;
    if (!arrowStep || !focusedCell) {
      return;
    }
    const [rowText = "", columnText = ""] = (
      focusedCell.dataset.rosterCell ?? ""
    ).split(":");
    let rowNumber = Number(rowText) + arrowStep[0];
    let columnNumber = Number(columnText) + arrowStep[1];
    // Step over tiles that cannot be opened (signed in, worked, closed).
    while (
      rowNumber >= 0 &&
      rowNumber < rosterRows.length &&
      columnNumber >= 0 &&
      columnNumber < weekDays.length
    ) {
      const nextCell = keyboardEvent.currentTarget.querySelector<HTMLElement>(
        `button[data-roster-cell="${rowNumber}:${columnNumber}"]`,
      );
      if (nextCell) {
        keyboardEvent.preventDefault();
        nextCell.focus();
        return;
      }
      rowNumber += arrowStep[0];
      columnNumber += arrowStep[1];
    }
  }

  function renderTile(
    rosterRow: RosterRow,
    rosterSlot: RosterSlot | null,
    rowNumber: number,
    columnNumber: number,
  ) {
    const weekDay = weekDays[columnNumber] ?? "";
    const dayLabel = `${formatWeekday(noonOf(weekDay))} ${parseDayKey(weekDay)?.day ?? ""}`;
    if (rosterSlot === null) {
      return <div className={TILE_CLASSES} aria-hidden="true" />;
    }
    const slotKind = slotKindOf(rosterSlot);
    const isSelected =
      rosterSlot.shiftId !== null && rosterSlot.shiftId === selectedShiftId;
    const cellPosition = `${rowNumber}:${columnNumber}`;

    if (slotKind === "CLOSED") {
      return (
        <div
          className={classNames(
            TILE_CLASSES,
            HATCHED_CLASSES,
            "text-sm text-content-muted",
          )}
        >
          Gate closed
        </div>
      );
    }

    if (slotKind === "EMPTY") {
      if (!isSlotAssignable(rosterSlot) || rosterSlot.shiftId === null) {
        return (
          <div
            className={classNames(
              TILE_CLASSES,
              "border border-dashed border-line-dashed text-sm text-content-muted",
            )}
          >
            No guard
          </div>
        );
      }
      const openedShiftId = rosterSlot.shiftId;
      return (
        <button
          type="button"
          data-roster-cell={cellPosition}
          aria-label={slotDescription(
            rosterRow,
            dayLabel,
            "no guard. Assign a shift",
          )}
          aria-haspopup="dialog"
          onClick={() => onOpenSlot(openedShiftId)}
          className={classNames(
            TILE_CLASSES,
            TILE_BUTTON_CLASSES,
            "text-base font-semibold",
            isSelected
              ? `${SELECTED_CLASSES} text-primary-500`
              : "border border-dashed border-warning-strong bg-warning-bg text-warning-fg hover:border-solid",
          )}
        >
          + Assign
        </button>
      );
    }

    const firstName = firstNameOf(rosterSlot.guard?.name ?? "");
    const stateLabel = slotStateLabel(rosterSlot.state);
    const tileContent = (
      <>
        <span className="block truncate text-base font-semibold">
          {firstName}
        </span>
        <span
          className={classNames(
            "block truncate text-tiny",
            rosterSlot.state === "MISSED"
              ? "font-semibold text-danger-fg"
              : "opacity-80",
          )}
        >
          {stateLabel}
        </span>
      </>
    );
    const tileClasses = classNames(
      TILE_CLASSES,
      isSelected ? SELECTED_CLASSES : toneTileClasses(rosterSlot.tone),
      // Today's live shifts are outlined.
      rosterSlot.state === "SIGNED_IN" && "ring-2 ring-inset ring-current",
      rosterSlot.state === "CANCELLED" && "opacity-60",
    );

    if (isSlotChangeable(rosterSlot) && rosterSlot.shiftId !== null) {
      const openedShiftId = rosterSlot.shiftId;
      return (
        <button
          type="button"
          data-roster-cell={cellPosition}
          aria-label={slotDescription(
            rosterRow,
            dayLabel,
            `${firstName}, ${stateLabel}. Change shift`,
          )}
          aria-haspopup="dialog"
          onClick={() => onOpenSlot(openedShiftId)}
          className={classNames(
            tileClasses,
            TILE_BUTTON_CLASSES,
            "hover:brightness-95",
          )}
        >
          {tileContent}
        </button>
      );
    }
    return <div className={tileClasses}>{tileContent}</div>;
  }

  return (
    <div className="overflow-x-auto px-5 pb-5">
      {/* The arrow keys are an extra way round the grid's own buttons. */}
      <table
        className="w-full min-w-[860px] table-fixed border-separate border-spacing-1.5"
        onKeyDown={moveFocus}
      >
        <caption className="sr-only">
          Shifts by gate and day. Use the arrow keys to move between slots.
        </caption>
        <colgroup>
          <col className="w-[150px]" />
          {weekDays.map((weekDay) => (
            <col key={weekDay} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <td />
            {weekDays.map((weekDay) => {
              const isToday = weekDay === today;
              return (
                <th
                  key={weekDay}
                  scope="col"
                  aria-current={isToday ? "date" : undefined}
                  className={classNames(
                    "rounded-sm px-2 py-1.5 text-center text-sm font-semibold",
                    isToday ? "bg-ink text-white" : "text-content-secondary",
                  )}
                >
                  {formatWeekday(noonOf(weekDay))} {parseDayKey(weekDay)?.day}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rosterRows.map((rosterRow, rowNumber) => (
            <tr key={rosterRow.key}>
              <th scope="row" className="pr-2 text-left align-middle">
                <span className="block truncate text-base font-semibold text-content">
                  {rosterRow.gateName}
                </span>
                <span className="block truncate text-tiny font-normal text-content-secondary">
                  {[rosterRow.template, rosterRow.hoursText]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </th>
              {rosterRow.slots.map((rosterSlot, columnNumber) => (
                <td key={weekDays[columnNumber]} className="p-0">
                  {renderTile(rosterRow, rosterSlot, rowNumber, columnNumber)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default RosterGrid;
