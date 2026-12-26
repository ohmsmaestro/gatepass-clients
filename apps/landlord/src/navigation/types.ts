import type { Schema } from "@gatepass/api-client";
import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { landlordNavigators, LandlordRouteName } from "./route-map";
import type { AccountRouteParameters } from "./route-parameters/account";
import type { DisputesRouteParameters } from "./route-parameters/disputes";
import type { LedgerRouteParameters } from "./route-parameters/ledger";
import type { PayoutRouteParameters } from "./route-parameters/payout";
import type { RemindersRouteParameters } from "./route-parameters/reminders";
import type { TeamRouteParameters } from "./route-parameters/team";

export type { LandlordRouteName };

export type LandlordNavigatorName = (typeof landlordNavigators)[number]["name"];

/**
 * Parameters of the routes whose real screens are built. Screens 126–149
 * keep theirs in `route-parameters/`, one file per feature.
 */
type BuiltRouteParameters = RemindersRouteParameters &
  LedgerRouteParameters &
  DisputesRouteParameters &
  PayoutRouteParameters &
  AccountRouteParameters &
  TeamRouteParameters &
  CoreRouteParameters;

/** Parameters of the routes of 100–125. */
type CoreRouteParameters = {
  SignIn:
    | {
        /** Why the user was sent back here. */
        notice?: "tooManyCodes";
      }
    | undefined;
  NewDeviceCode: {
    challengeId: string;
    /** Masked by the platform: "+234 802 ••• 0147". */
    destinationMasked: string;
    resendAt: string;
  };
  ResetPassword: { phone?: string } | undefined;
  ResetPasswordDone:
    | {
        /**
         * When the password changed, ISO 8601: from the reset answer, or
         * the device time of that answer.
         */
        changedAt?: string;
        /** When payouts resume, ISO 8601, when the reset answer said so. */
        payoutsResumeAt?: string;
      }
    | undefined;
  InviteLanding: { code?: string } | undefined;
  KycSuccess: {
    /** As the provider returned it; shown in upper case. */
    legalName: string;
    method: Schema<"LandlordKycRequest">["method"];
  };
  PayoutSaved: {
    bankName: string;
    lastFourDigits: string;
    accountName: string;
    schedule: Schema<"LandlordPayoutSchedule">;
  };
  Dashboard: undefined;
  Properties: undefined;
  /** With `propertyId` the form edits that property (pencil on 115). */
  AddProperty: { propertyId?: string } | undefined;
  /** The create response, so 114 renders without a request. */
  PropertyAdded: {
    propertyId: string;
    name: string;
    street: string;
    areaLga: string;
    type: Schema<"LandlordProperty">["type"];
    unitCount: number;
    /** Annual rent of the units that already have terms; absent when none has. */
    rentRollKobo?: number;
  };
  PropertyDetail: {
    propertyId: string;
    /** A confirmation to show on arrival. */
    notice?: "propertyUpdated";
  };
  /**
   * `unitId` configures that unit. With only `propertyId` ("Add unit" on
   * 115) the screen offers the property's units that have no terms yet.
   */
  AddUnit: { unitId?: string; propertyId?: string } | undefined;
  /** The saved listing, so 117 renders without a request. */
  UnitAdded: {
    unitId: string;
    unitName: string;
    propertyId?: string;
    propertyName?: string;
    bedrooms: number;
    furnishing: Schema<"LandlordUnitListing">["furnishing"];
    rentKobo: number;
    rentFrequency: Schema<"LandlordRentFrequency">;
    instalmentsAllowed: boolean;
    instalmentCount: number;
    /** "Right now this unit is Occupied" on 116; kept on the device (gap G-15). */
    isOccupied: boolean;
  };
  UnitDetail: { unitId: string };
  /** With `unitId` the unit is preselected. */
  InviteTenant: { unitId?: string } | undefined;
  /** The invite response, so 120 renders without a request. */
  TenantInvited: {
    firstName: string;
    unitName: string;
    propertyId?: string;
    propertyName?: string;
    inviteCode: string;
    /** ISO 8601 timestamp. */
    expiresAt: string;
  };
  TenantInvites:
    { filter?: "ALL" | Schema<"LandlordInviteStatus"> } | undefined;
  ProposeTerms: {
    tenancyId: string;
    unitId: string;
    /** "Suggest again": the tenant's counter-proposal this one answers. */
    parentProposalId?: string;
  };
  /** The proposal response, so 123 renders without a request. */
  TermsSent: {
    firstName: string;
    unitId: string;
    unitName: string;
    rentKobo: number;
    frequency: Schema<"LandlordRentFrequency">;
    /** `YYYY-MM-DD`. */
    periodStart: string;
    /** `YYYY-MM-DD`. */
    replyBy: string;
  };
  EndTenancy: { tenancyId: string; unitId: string };
  /** The ending response, so 125 renders without a request. */
  TenancyEnding: {
    firstName: string;
    /** `YYYY-MM-DD`. */
    moveOutOn: string;
    refundKobo: number;
    depositKobo: number;
    hasDeductions: boolean;
    stopAccessOnMoveOut: boolean;
    propertyId?: string;
    propertyName?: string;
    unitId: string;
  };
};

/**
 * Typed route names. A route's parameters are `undefined` until its ticket
 * adds the real type to `BuiltRouteParameters` (for example
 * `UnitDetail: { unitId: string }`). Navigators take the nested
 * `{ screen, params }` target.
 */
export type LandlordRouteParamList = {
  [
    RouteName in Exclude<
      LandlordRouteName | LandlordNavigatorName,
      keyof BuiltRouteParameters
    >
  ]: object | undefined;
} & BuiltRouteParameters;

export type LandlordNavigation =
  NativeStackNavigationProp<LandlordRouteParamList>;

/** `useNavigation` typed with the landlord route names and parameters. */
export function useLandlordNavigation(): LandlordNavigation {
  return useNavigation<LandlordNavigation>();
}

/** `useRoute` typed for one route: `useLandlordRoute<"NewDeviceCode">()`. */
export function useLandlordRoute<
  RouteName extends keyof LandlordRouteParamList,
>(): RouteProp<LandlordRouteParamList, RouteName> {
  return useRoute<RouteProp<LandlordRouteParamList, RouteName>>();
}
