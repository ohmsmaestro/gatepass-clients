import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { ForceUpdateScreen } from "./screens/ForceUpdateScreen";
import { InviteCodeEntrySheet } from "./screens/InviteCodeEntrySheet";
import { NewDeviceCodeScreen } from "./screens/NewDeviceCodeScreen";
import { NoLandlordAccessScreen } from "./screens/NoLandlordAccessScreen";
import { ResetPasswordDoneScreen } from "./screens/ResetPasswordDoneScreen";
import { ResetPasswordScreen } from "./screens/ResetPasswordScreen";
import { SignInScreen } from "./screens/SignInScreen";
import { SplashScreen } from "./screens/SplashScreen";

/** Route name → screen, for the routes this feature has built. */
export const authScreens: Partial<Record<LandlordRouteName, ComponentType>> = {
  Splash: SplashScreen,
  NoLandlordAccess: NoLandlordAccessScreen,
  ForceUpdate: ForceUpdateScreen,
  SignIn: SignInScreen,
  NewDeviceCode: NewDeviceCodeScreen,
  ResetPassword: ResetPasswordScreen,
  ResetPasswordDone: ResetPasswordDoneScreen,
  InviteCodeEntry: InviteCodeEntrySheet,
};

export { CodeEntry } from "./components/CodeEntry";
export { SplashArt } from "./components/SplashArt";
export { useCreatePin } from "./hooks/useCreatePin";
export { useResidentApp } from "./hooks/useResidentApp";
export { useSessionEntry } from "./hooks/useSessionEntry";
export { useSignOut } from "./hooks/useSignOut";
export {
  type NewPasswordFormValues,
  createPasswordChecklist,
  measurePasswordStrength,
  newPasswordFormSchema,
  passwordRefusalMessage,
} from "./model/passwordRules";
export { AppLockScreen } from "./screens/AppLockScreen";
