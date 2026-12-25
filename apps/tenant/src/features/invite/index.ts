/**
 * SignUpRole, LinkLandlord, InviteRequested (07–09).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { InviteRequested } from "./screens/InviteRequested";
import { LinkLandlord } from "./screens/LinkLandlord";
import { SignUpRole } from "./screens/SignUpRole";

/** Route name → screen, for the routes this feature has built. */
export const inviteScreens = {
  JoinInvite: SignUpRole,
  NoInvite: LinkLandlord,
  InviteRequestSent: InviteRequested,
} as const;
