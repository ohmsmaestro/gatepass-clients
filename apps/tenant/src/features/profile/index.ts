/**
 * Profile, Settings, EditProfile, ProfileSaved, Security, ChangePassword, PasswordChanged, ChangePhone, PhoneChanged (48–56).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { ChangePassword } from "./screens/ChangePassword";
import { ChangePhone } from "./screens/ChangePhone";
import { EditProfile } from "./screens/EditProfile";
import { PasswordChanged } from "./screens/PasswordChanged";
import { PhoneChanged } from "./screens/PhoneChanged";
import { Profile } from "./screens/Profile";
import { ProfileSaved } from "./screens/ProfileSaved";
import { Security } from "./screens/Security";
import { Settings } from "./screens/Settings";

/** Route name → screen, for the routes this feature has built. */
export const profileScreens = {
  Me: Profile,
  Settings,
  EditProfile,
  ProfileSaved,
  Security,
  ChangePassword,
  PasswordChanged,
  ChangePhone,
  PhoneChanged,
} as const;
