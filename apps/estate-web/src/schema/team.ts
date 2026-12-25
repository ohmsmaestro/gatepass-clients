import * as yup from "yup";
import type { TeamRole } from "@/api/interfaces/team";
import { nigerianPhoneRule, workEmailRule } from "./common";

interface RoleOption {
  value: TeamRole;
  title: string;
  description: string;
}

/** Role cards of 202 · Settings — Invite team member, in the design's order. */
export const INVITE_ROLE_OPTIONS: RoleOption[] = [
  {
    value: "FRONT_DESK",
    title: "Front desk",
    description:
      "Gate activity, incidents, houses and residents. No money or settings.",
  },
  {
    value: "SECURITY_LEAD",
    title: "Security lead",
    description: "Gates, incidents, guards and the shift roster",
  },
  {
    value: "ACCOUNTS",
    title: "Accounts",
    description: "Levies, payments and statements only",
  },
];

/** not designed: the edit modal offers all four roles (estate PRD 6.13). */
export const EDIT_ROLE_OPTIONS: RoleOption[] = [
  {
    value: "ESTATE_MANAGER",
    title: "Estate manager",
    description: "Everything, including settings and the team",
  },
  ...INVITE_ROLE_OPTIONS,
];

const TEAM_ROLES: TeamRole[] = EDIT_ROLE_OPTIONS.map(
  (roleOption) => roleOption.value,
);

/** 202 · Settings — Invite team member */
export const inviteTeamMemberSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .required("Enter their full name")
    .min(2, "The name needs at least 2 characters")
    .max(80, "Keep the name to 80 characters"),
  email: workEmailRule.required("Enter their work email"),
  phone: nigerianPhoneRule,
  role: yup.string().oneOf(TEAM_ROLES).required("Choose a role"),
});

export const editTeamMemberSchema = yup.object({
  role: yup.string().oneOf(TEAM_ROLES).required("Choose a role"),
});
