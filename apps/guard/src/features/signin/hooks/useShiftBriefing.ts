import { useQuery } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import {
  ensureGuardToken,
  rememberRosteredShift,
} from "../../../services/session/guardSession";

/**
 * `GET /guard/shift/current` for the guard who has just signed in. A guard
 * who signed in offline is first upgraded to a guard token; when that is not
 * possible the query fails and the screen falls back to what is on the phone.
 */
export function useShiftBriefing(guardId: string | null) {
  return useQuery({
    queryKey: ["guard", "shiftBriefing", guardId],
    enabled: guardId !== null,
    async queryFn() {
      if (!(await ensureGuardToken())) {
        throw new Error("There is no guard token for the briefing.");
      }
      const briefing = await guardApi.getCurrentShift();
      await rememberRosteredShift(
        briefing.assignment.shiftId,
        briefing.assignment.startsAt,
        briefing.assignment.endsAt,
      );
      return briefing;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}
