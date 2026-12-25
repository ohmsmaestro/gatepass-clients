import { formatInviteCode, isInviteCode } from "@gatepass/core";
import type {
  LinkingOptions,
  NavigatorScreenParams,
  ParamListBase,
} from "@react-navigation/native";
import { Linking } from "react-native";
import { deliverLandlordTarget } from "./targetDelivery";
import { targetFromLink } from "./targets";

/**
 * Invite links and `gatepass://landlord/…` links (SYSTEM_DESIGN section 9).
 *
 * The invite link `gatepass.ng/i/PLM-4K7Q` is mapped by path: it opens
 * 103 · Landlord invite (LandlordInviteLink.dc.html) for that code, signed
 * out or signed in; one that starts the app is picked up by the splash
 * screen (`inviteCodeFromLink`).
 *
 * `gatepass://landlord/receipts/{reference}`, `…/disputes/{id}`,
 * `…/units/{id}`, `…/invites`, `…/ledger`, `…/settlements`, `…/reminders`,
 * `…/payout` and `…/notifications` are not mapped by path, because their
 * routes exist only behind the bootstrap gate: they are turned into a
 * target (`targets.ts`) that opens above its tab root at once, or after the
 * gate when the app is not ready (`targetDelivery.ts`). Push taps use the
 * same targets (`shared/push`).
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
  // A link that starts the app: a landlord target waits for the gate.
  async getInitialURL() {
    const initialLink = await Linking.getInitialURL();
    const target = targetFromLink(initialLink ?? null);
    if (target !== null) {
      deliverLandlordTarget(target);
      return null;
    }
    return initialLink;
  },
  // A link while the app runs: a landlord target opens above its tab root.
  subscribe(handleLink) {
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const target = targetFromLink(url);
      if (target !== null) {
        deliverLandlordTarget(target);
      } else {
        handleLink(url);
      }
    });
    return () => subscription.remove();
  },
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
