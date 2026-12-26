import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { AccountScreen } from "./screens/AccountScreen";
import { ChangePasswordScreen } from "./screens/ChangePasswordScreen";
import { HelpArticleScreen } from "./screens/HelpArticleScreen";
import { HelpScreen } from "./screens/HelpScreen";
import {
  LicencesScreen,
  PrivacyPolicyScreen,
  TermsScreen,
} from "./screens/LegalDocumentScreen";
import { PasswordChangedScreen } from "./screens/PasswordChangedScreen";
import { ProfileSavedScreen } from "./screens/ProfileSavedScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { SignOutSheetScreen } from "./screens/SignOutSheetScreen";
import { SupportChatScreen } from "./screens/SupportChatScreen";
import { YourDataScreen } from "./screens/YourDataScreen";

export { PendingClosureSheet } from "./components/PendingClosureSheet";

export { useLegalDocument } from "./hooks/useLegalDocument";

/**
 * Account, profile, settings, password, help, legal, sign out (137, 140–142, 144–149).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const accountScreens: Partial<Record<LandlordRouteName, ComponentType>> =
  {
    Account: AccountScreen,
    Profile: ProfileScreen,
    ProfileSaved: ProfileSavedScreen,
    Settings: SettingsScreen,
    SignOutSheet: SignOutSheetScreen,
    ChangePassword: ChangePasswordScreen,
    PasswordChanged: PasswordChangedScreen,
    Help: HelpScreen,
    HelpArticle: HelpArticleScreen,
    SupportChat: SupportChatScreen,
    PrivacyPolicy: PrivacyPolicyScreen,
    Terms: TermsScreen,
    Licences: LicencesScreen,
    YourData: YourDataScreen,
  };
