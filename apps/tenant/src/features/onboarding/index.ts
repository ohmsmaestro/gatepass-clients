/**
 * Welcome, SignupPhone, SignupOtp, CreatePassword, NotifPermission, InviteReview, TenancyLinked, FirstRun (10–15).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { CreatePassword } from "./screens/CreatePassword";
import { FirstRun } from "./screens/FirstRun";
import { InviteReview } from "./screens/InviteReview";
import { NotifPermission } from "./screens/NotifPermission";
import { SignupOtp } from "./screens/SignupOtp";
import { SignupPhone } from "./screens/SignupPhone";
import { TenancyLinked } from "./screens/TenancyLinked";
import { Welcome } from "./screens/Welcome";

/** Route name → screen, for the routes this feature has built. */
export const onboardingScreens = {
  Welcome,
  SignupPhone,
  SignupOtp,
  CreatePassword,
  NotifPermission,
  InviteReview,
  TenancyLinked,
  FirstPass: FirstRun,
} as const;
