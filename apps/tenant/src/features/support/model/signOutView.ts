import type { Schema } from "@gatepass/api-client";
import { firstNameOf } from "@gatepass/core";

type Pass = Schema<"TenantPass">;

/** How many names the sheet lists before "and N more". */
const LISTED_NAME_COUNT = 3;

/**
 * The name the sheet uses for a pass: a guest by first name ("Kemi"),
 * staff by the name they are known by ("Mama Ada"), an event by its name.
 */
function passShortName(pass: Pass): string {
  if (pass.type === "EVENT") {
    return pass.event?.name?.trim() ?? "";
  }
  const guestName = pass.guestName?.trim() ?? "";
  if (guestName === "") {
    return pass.company?.trim() ?? "";
  }
  return pass.type === "GUEST" ? firstNameOf(guestName) : guestName;
}

/**
 * Who can still get in while the user is signed out: the first three names
 * and how many passes are left unnamed (66 · Sign out).
 */
export function activePassNames(
  passes: readonly Pass[],
  activeCount: number,
): { names: string[]; moreCount: number } {
  const names = passes
    .map(passShortName)
    .filter((name) => name !== "")
    .slice(0, LISTED_NAME_COUNT);
  return { names, moreCount: Math.max(activeCount - names.length, 0) };
}
