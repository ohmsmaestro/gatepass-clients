/** Parameters of the account, settings and support routes (136, 137, 140–149). */
export type AccountRouteParameters = {
  Account: undefined;
  Profile: undefined;
  ProfileSaved: { emailRemoved?: boolean } | undefined;
  Settings: undefined;
  SignOutSheet: undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  ChangePassword: undefined;
  /** ISO 8601 timestamp, when the change started a payout hold. */
  PasswordChanged: { payoutHoldUntil?: string } | undefined;
  Help: undefined;
  HelpArticle: { articleId: string };
  /** `prefilledMessage`: "Payment {reference}" from "Report" on 129. */
  SupportChat: { prefilledMessage?: string } | undefined;
  PrivacyPolicy: undefined;
  Terms: undefined;
  Licences: undefined;
  /** Not designed: data export and account closure, opened from 142. */
  YourData: undefined;
};
