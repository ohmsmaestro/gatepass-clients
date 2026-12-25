import type {
  LinkingOptions,
  NavigatorScreenParams,
  ParamListBase,
} from "@react-navigation/native";

/**
 * Deep-link and universal-link prefixes (tenant SYSTEM_DESIGN 9.3).
 *
 * Only the invite link is mapped so far: `gatepass.ng/i/PLM-4K7Q` opens
 * 07 · Join with an invite (SignUpRole.dc.html) with the code filled in.
 * It resolves while the user is signed out; the rest of the link table
 * arrives with the deep-link ticket.
 */
export const linkingPrefixes = ["gatepass://", "https://gatepass.ng"] as const;

interface LinkedRouteParamList {
  AuthStack: NavigatorScreenParams<{ JoinInvite: { code?: string } }>;
}

const linkedRoutes: LinkingOptions<LinkedRouteParamList> = {
  prefixes: [...linkingPrefixes],
  config: {
    screens: {
      AuthStack: {
        screens: {
          JoinInvite: "i/:code",
        },
      },
    },
  },
};

/** Typed loosely for the container, whose route list is built from the route map. */
export const linking = linkedRoutes as LinkingOptions<ParamListBase>;
