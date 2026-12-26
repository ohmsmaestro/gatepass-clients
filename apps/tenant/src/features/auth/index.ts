/**
 * Splash, SignIn, NewDevice, AppLock, ForgotPassword, ResetSuccess, CreatePin, ChangePin (01–06).
 *
 * The feature's route registrations, for the navigator and the app shell.
 * Hooks, services and models for other features are in `shared.ts`; nothing
 * imports from the folders below.
 */
import { ChangePin } from "./screens/ChangePin";
import { CreatePin } from "./screens/CreatePin";
import { ForceUpdate } from "./screens/ForceUpdate";
import { ForgotPassword } from "./screens/ForgotPassword";
import { NewDevice } from "./screens/NewDevice";
import { ResetSuccess } from "./screens/ResetSuccess";
import { SignIn } from "./screens/SignIn";
import { Splash } from "./screens/Splash";

/** Route name → screen, for the routes this feature has built. */
export const authScreens = {
  Boot: Splash,
  SignIn,
  NewDeviceOtp: NewDevice,
  ResetPassword: ForgotPassword,
  ResetPasswordDone: ResetSuccess,
  CreatePin,
  ChangePin,
  ForceUpdate,
} as const;

/** The lock overlay (04) and the privacy cover; mounted by App.tsx, not by a navigator. */
export { AppLock } from "./screens/AppLock";
