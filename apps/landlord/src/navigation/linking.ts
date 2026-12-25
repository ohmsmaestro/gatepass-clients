import { formatInviteCode, isInviteCode } from "@gatepass/core";
import type {
  LinkingOptions,
  NavigatorScreenParams,
  ParamListBase,
} from "@react-navigation/native";

/**
 * Invite links, `gatepass://landlord/…` and push type → route.
 *
 * Only the invite link is mapped so far: `gatepass.ng/i/PLM-4K7Q` opens
 * 103 · Landlord invite (LandlordInviteLink.dc.html) for that code. It
 * resolves while the user is signed out; a link that starts the app is
 * picked up by the splash screen (`inviteCodeFromLink`). The rest of the
 * link table arrives with the deep-link ticket.
 */
export const linkingPrefixes = [
  "gatepass-landlord://",
  "gatepass://landlord",
  "https://gatepass.ng",
] as const;

interface LinkedRouteParamList {
  RegistrationStack: NavigatorScreenParams<{
    InviteLanding: { code?: string };
  }>;
}

const linkedRoutes: LinkingOptions<LinkedRouteParamList> = {
  prefixes: [...linkingPrefixes],
  config: {
    screens: {
      RegistrationStack: {
        screens: {
          InviteLanding: "i/:code",
        },
      },
    },
  },
};

/** Typed loosely for the container, whose route list is built from the route map. */
export const linking = linkedRoutes as LinkingOptions<ParamListBase>;

const INVITE_LINK_PATTERN = /\/i\/([A-Za-z0-9-]+)\/?(?:[?#].*)?$/;

/** The invite code of an invite link, or `null` for any other link. */
export function inviteCodeFromLink(link: string | null): string | null {
  if (link === null) {
    return null;
  }
  const isOwnLink = linkingPrefixes.some((prefix) => link.startsWith(prefix));
  const pathCode = INVITE_LINK_PATTERN.exec(link)?.[1];
  if (!isOwnLink || pathCode === undefined) {
    return null;
  }
  const inviteCode = formatInviteCode(pathCode);
  return isInviteCode(inviteCode) ? inviteCode : null;
}
