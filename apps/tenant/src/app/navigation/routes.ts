import type { Schema } from "@gatepass/api-client";
import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type {
  tenantNavigators,
  TenantRouteName,
} from "../../navigation/route-map";

export type { TenantRouteName };

export type TenantNavigatorName = (typeof tenantNavigators)[number]["name"];

/** Parameters of the routes whose real screens are built. */
type BuiltRouteParameters = {
  SignIn:
    | {
        /** Why the user was sent back here. */
        notice?: "tooManyCodes";
      }
    | undefined;
  NewDeviceOtp: {
    challengeId: string;
    /** Masked by the platform: "+234 803 ••• 7781". */
    destinationMasked: string;
    resendAt: string;
  };
  ResetPassword: { phone?: string } | undefined;
  JoinInvite: { code?: string } | undefined;
  InviteRequestSent: { sentToPhone?: string } | undefined;
  InviteReview:
    | {
        /** Defaults to the invited tenancy in the memberships. */
        inviteId?: string;
        /** Set by `TermsChange` after a suggestion was sent to the landlord. */
        hasPendingSuggestion?: boolean;
      }
    | undefined;
  TenancyLinked: {
    unitLabel: string;
    estateName?: string;
    landlordName: string;
    /** `YYYY-MM-DD`; absent when the platform did not say. */
    nextDueOn?: string;
  };
  TermsChange: { inviteId?: string; proposalId?: string } | undefined;
  LegalDocument: { type: Schema<"AuthLegalDocumentType"> } | undefined;
  NewPass:
    | {
        /** Preselects the pass type. */
        type?: Schema<"TenantPass">["type"];
        /** Prefills the name, e.g. from a recent guest. */
        name?: string;
        /** Edit mode: the pass whose time and note are changed. */
        passId?: string;
      }
    | undefined;
  WhenSheet:
    | {
        /**
         * The pass whose time is changed ("Edit time" on 20). Without it
         * the sheet edits the draft of the New pass sheet (19).
         */
        passId?: string;
      }
    | undefined;
  PassShare: {
    passId: string;
    /** Seconds from opening the New pass sheet to the created pass. */
    createdInSeconds?: number;
  };
  PassDetail: { passId: string; ask?: boolean };
  PassCancelled: {
    passId: string;
    variant?: "pass" | "event";
    /**
     * The code as it read before the pass was revoked; the platform
     * retires it, so the pass no longer carries it.
     */
    gateCode?: string;
  };
};

/**
 * Typed route names. A route's parameters are `undefined` until its ticket
 * adds the real type to `BuiltRouteParameters` (for example
 * `PassDetail: { passId: string; ask?: boolean }`).
 */
export type TenantRouteParamList = {
  [
    RouteName in Exclude<
      TenantRouteName | TenantNavigatorName,
      keyof BuiltRouteParameters
    >
  ]: object | undefined;
} & BuiltRouteParameters;

export type TenantNavigation = NativeStackNavigationProp<TenantRouteParamList>;

/** `useNavigation` typed with the tenant route names and parameters. */
export function useTenantNavigation(): TenantNavigation {
  return useNavigation<TenantNavigation>();
}

/** `useRoute` typed for one route: `useTenantRoute<"NewDeviceOtp">()`. */
export function useTenantRoute<
  RouteName extends keyof TenantRouteParamList,
>(): RouteProp<TenantRouteParamList, RouteName> {
  return useRoute<RouteProp<TenantRouteParamList, RouteName>>();
}
