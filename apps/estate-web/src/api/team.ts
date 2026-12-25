import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type {
  RoleDefinition,
  TeamInviteRequest,
  TeamMember,
  TeamMemberRoleUpdate,
} from "@/api/interfaces/team";
import { maskPhone } from "@/utils/functions/format";

/* Design preview: the team drawn on 201 · Settings — Team & roles. */

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * MILLISECONDS_PER_HOUR).toISOString();
}

let previewTeam: TeamMember[] = [
  {
    id: "00000000-0000-4000-8000-0000000007a1",
    userId: "00000000-0000-4000-8000-0000000007b1",
    name: "Funmi Adeyemi",
    email: "funmi@palmestate.ng",
    phoneMasked: "+234 809 ••• 2200",
    role: "ESTATE_MANAGER",
    status: "ACTIVE",
    lastActiveAt: hoursAgo(0),
    security: "TWO_STEP_ON",
    you: true,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000007a2",
    userId: "00000000-0000-4000-8000-0000000007b2",
    name: "Bayo Ojo",
    email: "bayo@palmestate.ng",
    phoneMasked: "+234 803 ••• 4410",
    role: "SECURITY_LEAD",
    status: "ACTIVE",
    lastActiveAt: hoursAgo(3),
    security: "TWO_STEP_ON",
    you: false,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000007a3",
    userId: "00000000-0000-4000-8000-0000000007b3",
    name: "Ifeoma Kalu",
    email: "accounts@palmestate.ng",
    phoneMasked: "+234 805 ••• 7716",
    role: "ACCOUNTS",
    status: "ACTIVE",
    lastActiveAt: hoursAgo(26),
    security: "TWO_STEP_ON",
    you: false,
    version: 1,
  },
  {
    id: "00000000-0000-4000-8000-0000000007a4",
    userId: "00000000-0000-4000-8000-0000000007b4",
    name: "Rotimi Alabi",
    email: "rotimi.alabi@gmail.com",
    phoneMasked: "+234 802 ••• 0093",
    role: "FRONT_DESK",
    status: "INVITED",
    lastActiveAt: null,
    security: "INVITED",
    you: false,
    version: 1,
  },
];

const PREVIEW_ROLES: RoleDefinition[] = [
  {
    role: "ESTATE_MANAGER",
    label: "Estate manager",
    areas: ["GATES", "GUARDS", "PEOPLE", "MONEY", "SETTINGS"],
  },
  { role: "SECURITY_LEAD", label: "Security lead", areas: ["GATES", "GUARDS"] },
  { role: "ACCOUNTS", label: "Accounts", areas: ["MONEY"] },
  { role: "FRONT_DESK", label: "Front desk", areas: ["GATES", "PEOPLE"] },
];

const MEMBER_NOT_FOUND_ERROR = {
  status: 404,
  code: "NOT_FOUND",
  message: "This person is no longer on the team.",
};

function isLastPreviewManager(memberId: string): boolean {
  const managers = previewTeam.filter(
    (teamMember) => teamMember.role === "ESTATE_MANAGER",
  );
  return managers.length === 1 && managers[0]?.id === memberId;
}

const LAST_MANAGER_ERROR = {
  status: 409,
  code: "LAST_ESTATE_MANAGER",
  message: "An estate needs at least one estate manager.",
};

/* Endpoint functions: estate managers only (`x-roles`). */

function getTeamApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewTeam);
  }
  return handleRequest<TeamMember[]>(() => clientRequest().get("estate/team"));
}

function getRolesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(PREVIEW_ROLES);
  }
  return handleRequest<RoleDefinition[]>(() =>
    clientRequest().get("estate/roles"),
  );
}

function inviteTeamMemberApi(inviteRequest: TeamInviteRequest) {
  if (IS_DESIGN_PREVIEW) {
    const isEmailInUse = previewTeam.some(
      (teamMember) =>
        teamMember.email.toLowerCase() === inviteRequest.email.toLowerCase(),
    );
    if (isEmailInUse) {
      return designPreviewError<TeamMember>({
        status: 409,
        code: "TEAM_EMAIL_IN_USE",
        message: "Someone on the team already uses this email.",
      });
    }
    const invitedMember: TeamMember = {
      id: `00000000-0000-4000-8000-${String(Date.now()).padStart(12, "0")}`,
      name: inviteRequest.fullName,
      email: inviteRequest.email,
      phoneMasked: maskPhone(inviteRequest.phone),
      role: inviteRequest.role,
      status: "INVITED",
      lastActiveAt: null,
      security: "INVITED",
      you: false,
      version: 1,
    };
    previewTeam = [...previewTeam, invitedMember];
    return designPreviewResponse(invitedMember);
  }
  return handleRequest<TeamMember>(() =>
    clientRequest().post("estate/team/invites", inviteRequest),
  );
}

function resendTeamInviteApi(memberId: string) {
  if (IS_DESIGN_PREVIEW) {
    const invitedMember = previewTeam.find(
      (teamMember) => teamMember.id === memberId,
    );
    return invitedMember
      ? designPreviewResponse(invitedMember)
      : designPreviewError<TeamMember>(MEMBER_NOT_FOUND_ERROR);
  }
  return handleRequest<TeamMember>(() =>
    clientRequest().post(`estate/team/${encodeURIComponent(memberId)}/resend`),
  );
}

function updateTeamMemberRoleApi({
  memberId,
  version,
  role,
}: TeamMemberRoleUpdate) {
  if (IS_DESIGN_PREVIEW) {
    const currentMember = previewTeam.find(
      (teamMember) => teamMember.id === memberId,
    );
    if (!currentMember) {
      return designPreviewError<TeamMember>(MEMBER_NOT_FOUND_ERROR);
    }
    if (version !== currentMember.version) {
      return designPreviewError<TeamMember>({
        status: 409,
        code: "CONFLICT_STALE_VERSION",
        message: "The resource was changed by someone else.",
      });
    }
    if (role !== "ESTATE_MANAGER" && isLastPreviewManager(memberId)) {
      return designPreviewError<TeamMember>(LAST_MANAGER_ERROR);
    }
    const updatedMember = { ...currentMember, role, version: version + 1 };
    previewTeam = previewTeam.map((teamMember) =>
      teamMember.id === memberId ? updatedMember : teamMember,
    );
    return designPreviewResponse(updatedMember);
  }
  return handleRequest<TeamMember>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/team/${encodeURIComponent(memberId)}`,
      { role },
    ),
  );
}

function removeTeamMemberApi(memberId: string) {
  if (IS_DESIGN_PREVIEW) {
    if (isLastPreviewManager(memberId)) {
      return designPreviewError<void>(LAST_MANAGER_ERROR);
    }
    previewTeam = previewTeam.filter(
      (teamMember) => teamMember.id !== memberId,
    );
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest().delete(`estate/team/${encodeURIComponent(memberId)}`),
  );
}

export {
  getTeamApi,
  getRolesApi,
  inviteTeamMemberApi,
  resendTeamInviteApi,
  updateTeamMemberRoleApi,
  removeTeamMemberApi,
};
