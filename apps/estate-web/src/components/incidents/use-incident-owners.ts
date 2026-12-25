import { useMemo } from "react";
import { getTeamApi } from "@/api/team";
import { useFetcher } from "@/components/hooks/use-fetcher";

/** Roles that hold Gates & incidents, and so may own an incident. */
const OWNER_ROLES: readonly string[] = [
  "ESTATE_MANAGER",
  "SECURITY_LEAD",
  "FRONT_DESK",
];

export interface IncidentOwnerOption {
  userId: string;
  name: string;
}

/**
 * Team members who may own an incident, for the owner pickers. The team
 * list is the estate managers' to read: for every other role (and before
 * the platform serves it) the list is empty and no picker is offered.
 */
export function useIncidentOwners(isNeeded: boolean): IncidentOwnerOption[] {
  const teamRequest = useFetcher(getTeamApi, { page: isNeeded ? 1 : 0 }, [
    "page",
  ]);
  const teamMembers = teamRequest.error ? undefined : teamRequest.response;

  return useMemo(
    () =>
      (teamMembers ?? []).flatMap((teamMember) =>
        teamMember.userId &&
        teamMember.status !== "INVITED" &&
        teamMember.status !== "REMOVED" &&
        OWNER_ROLES.includes(teamMember.role)
          ? [{ userId: teamMember.userId, name: teamMember.name }]
          : [],
      ),
    [teamMembers],
  );
}
