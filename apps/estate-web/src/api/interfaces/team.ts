import type { Schema } from "@gatepass/api-client";

/** `GET /estate/team`: 201 · Settings — Team & roles. */
export type TeamMember = Schema<"EstateTeamMember">;
export type TeamRole = Schema<"EstateConsoleRole">;
export type TeamArea = Schema<"EstateArea">;

/** `GET /estate/roles`: the fixed role matrix. */
export type RoleDefinition = Schema<"EstateRoleDefinition">;

/** `POST /estate/team/invites`: 202 · Settings — Invite team member. */
export type TeamInviteRequest = Schema<"EstateTeamInviteRequest">;

export interface TeamMemberRoleUpdate extends Schema<"EstateTeamMemberUpdateRequest"> {
  /** Path parameter; not part of the request body. */
  memberId: string;
  /** Sent as `If-Match`; not part of the request body. */
  version: number;
}
