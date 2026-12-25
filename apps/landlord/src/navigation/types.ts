import type { Schema } from "@gatepass/api-client";
import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { landlordNavigators, LandlordRouteName } from "./route-map";

export type { LandlordRouteName };

export type LandlordNavigatorName = (typeof landlordNavigators)[number]["name"];

/** Parameters of the routes whose real screens are built. */
type BuiltRouteParameters = {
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
        /** Device time of the successful reset, ISO 8601. */
        changedAt?: string;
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
