import { analytics } from "../../../shared/analytics/analytics";
import type { Schema } from "@gatepass/api-client";
import type { IconName } from "@gatepass/mobile-ui";

export type NeedsYouItem = Schema<"LandlordNeedsYouItem">;

interface NeedsYouPresentation {
  icon: IconName;
  /** Colour of the icon tile and of the chip. */
  tone: "deny" | "check" | "neutral";
}

/**
 * Icon and colour per kind of task (design 111: dispute red, late unit
 * amber, pending invite grey). The words come from the platform.
 */
const NEEDS_YOU_PRESENTATIONS: Record<
  NeedsYouItem["type"],
  NeedsYouPresentation
> = {
  DISPUTE: { icon: "warning", tone: "deny" },
  LATE_UNIT: { icon: "clock", tone: "check" },
  INVITE_PENDING: { icon: "people", tone: "neutral" },
  OFFAPP_AWAITING: { icon: "cash", tone: "check" },
  PROPOSAL_COUNTERED: { icon: "repeat", tone: "check" },
};

/**
 * How a "Needs you" row is drawn, or `null` for a kind this version of the
 * app does not know: such a row is skipped.
 */
export function needsYouPresentation(
  item: NeedsYouItem,
): NeedsYouPresentation | null {
  return (
    (NEEDS_YOU_PRESENTATIONS as Partial<Record<string, NeedsYouPresentation>>)[
      item.type
    ] ?? null
  );
}

/**
 * Says that the platform sent a "Needs you" kind this version does not
 * know (TICKETS LND-145): one analytics event per kind, by its name
 * only, and a warning in a development build.
 */
export function reportUnknownNeedsYouKinds(
  items: readonly NeedsYouItem[],
): void {
  const unknownKinds = new Set(
    items
      .filter((item) => needsYouPresentation(item) === null)
      .map((item): string => item.type),
  );
  for (const unknownKind of unknownKinds) {
    analytics.track("lnd_needs_you_unknown_kind", { type: unknownKind });
    if (__DEV__) {
      console.warn(
        `Dashboard: "Needs you" kind "${unknownKind}" is not known to this version and was skipped.`,
      );
    }
  }
}

/** The filter of "Due this cycle". */
export type DueFilter = "ALL" | "OWING" | "PAID";

/** "Owing" is every row that is not paid: late, part-paid and not yet due. */
export function matchesDueFilter(
  status: Schema<"LandlordUnitRentStatus">,
  dueFilter: DueFilter,
): boolean {
  if (dueFilter === "ALL") {
    return true;
  }
  return dueFilter === "PAID" ? status === "PAID" : status !== "PAID";
}
