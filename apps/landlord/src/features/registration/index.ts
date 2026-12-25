import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { CreatePinScreen } from "./screens/CreatePinScreen";
import { InviteLandingScreen } from "./screens/InviteLandingScreen";
import { KycScreen } from "./screens/KycScreen";
import { KycSuccessScreen } from "./screens/KycSuccessScreen";
import { SignupDetailsScreen } from "./screens/SignupDetailsScreen";
import { SignupPasswordScreen } from "./screens/SignupPasswordScreen";
import { SignupVerifyPhoneScreen } from "./screens/SignupVerifyPhoneScreen";

/** Route name → screen, for the routes this feature has built. */
export const registrationScreens: Partial<
  Record<LandlordRouteName, ComponentType>
> = {
  InviteLanding: InviteLandingScreen,
  SignupDetails: SignupDetailsScreen,
  SignupVerifyPhone: SignupVerifyPhoneScreen,
  SignupPassword: SignupPasswordScreen,
  CreatePin: CreatePinScreen,
  Kyc: KycScreen,
  KycSuccess: KycSuccessScreen,
};

export { RegistrationProgress } from "./components/RegistrationProgress";
