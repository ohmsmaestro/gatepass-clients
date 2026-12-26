/**
 * Landlord app navigation map, transcribed from
 * docs/03-landlord-app/ARCHITECTURE.md sections 2, 4 and 5.
 */
import type {
  DesignNavigatorDefinition,
  DesignRouteDefinition,
  DesignRouteName,
  UnregisteredExitTargets,
} from "@gatepass/mobile-shell";

export const landlordNavigators = [
  { name: "Root", type: "stack", parent: null },
  { name: "AuthStack", type: "stack", parent: "Root" },
  { name: "RegistrationStack", type: "stack", parent: "Root" },
  { name: "MainTabs", type: "tabs", parent: "Root" },
  {
    name: "OverviewStack",
    type: "stack",
    parent: "MainTabs",
    tabLabel: "Overview",
  },
  { name: "UnitsStack", type: "stack", parent: "MainTabs", tabLabel: "Units" },
  {
    name: "LedgerStack",
    type: "stack",
    parent: "MainTabs",
    tabLabel: "Ledger",
  },
  {
    name: "AccountStack",
    type: "stack",
    parent: "MainTabs",
    tabLabel: "Account",
  },
] as const satisfies readonly DesignNavigatorDefinition[];

export const landlordRoutes = [
  {
    name: "SignIn",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 100,
        title: "Landlord sign in",
        designFile: "LandlordSignIn.dc.html",
      },
    ],
    exits: [
      { label: "Sign in", target: "Dashboard", note: "through the gate" },
      { label: "Sign in", target: "NewDeviceCode", note: "new device" },
      { label: "Forgot password?", target: "ResetPassword" },
      { label: "Accept invite", target: "InviteLanding" },
      {
        label: "Resident",
        target: null,
        note: "tenant sign-in 02 (Tenant app)",
      },
    ],
  },
  {
    name: "ResetPassword",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 101,
        title: "Reset password",
        designFile: "LandlordForgot.dc.html",
      },
    ],
    exits: [{ label: "Save password", target: "ResetPasswordDone" }],
  },
  {
    name: "ResetPasswordDone",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 102,
        title: "Landlord password reset",
        designFile: "LandlordResetDone.dc.html",
      },
    ],
    exits: [{ label: "Sign in", target: "SignIn" }],
  },
  {
    name: "InviteLanding",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 103,
        title: "Landlord invite",
        designFile: "LandlordInviteLink.dc.html",
      },
    ],
    exits: [
      { label: "Accept invite", target: "SignupDetails" },
      { label: "Sign in", target: "SignIn" },
    ],
  },
  {
    name: "SignupDetails",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 104,
        title: "Your details",
        designFile: "LandlordSignup.dc.html",
      },
    ],
    exits: [{ label: "Continue", target: "SignupVerifyPhone" }],
  },
  {
    name: "SignupVerifyPhone",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 105,
        title: "Confirm your number",
        designFile: "LandlordVerifyPhone.dc.html",
      },
    ],
    exits: [{ label: "Verify", target: "SignupPassword" }],
  },
  {
    name: "SignupPassword",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 106,
        title: "Create a password",
        designFile: "LandlordPassword.dc.html",
      },
    ],
    exits: [
      {
        label: "Continue",
        target: "CreatePin",
        note: "PIN creation step, then 107",
      },
    ],
  },
  {
    name: "Kyc",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 107,
        title: "Verify your identity",
        designFile: "LandlordKyc.dc.html",
      },
    ],
    exits: [{ label: "Verify", target: "KycSuccess" }],
  },
  {
    name: "KycSuccess",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [
      {
        screenNumber: 108,
        title: "Identity verified",
        designFile: "KycSuccess.dc.html",
      },
    ],
    exits: [
      { label: "Add payout account", target: "PayoutSetup" },
      { label: "Go to dashboard", target: "Dashboard" },
    ],
  },
  {
    name: "PayoutSetup",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "payout",
    designScreens: [
      {
        screenNumber: 109,
        title: "Payout account",
        designFile: "PayoutSetup.dc.html",
      },
    ],
    exits: [{ label: "Save payout account", target: "PayoutSaved" }],
  },
  {
    name: "PayoutSaved",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "payout",
    designScreens: [
      {
        screenNumber: 110,
        title: "Payout account saved",
        designFile: "PayoutAdded.dc.html",
      },
    ],
    exits: [
      { label: "Add your first property", target: "AddProperty" },
      { label: "Go to dashboard", target: "Dashboard" },
    ],
  },
  {
    name: "Dashboard",
    navigator: "OverviewStack",
    kind: "screen",
    featureFolder: "dashboard",
    designScreens: [
      {
        screenNumber: 111,
        title: "Landlord dashboard",
        designFile: "Landlord.dc.html",
      },
    ],
    exits: [
      { label: "Avatar", target: "Account" },
      { label: "Properties link", target: "Properties" },
      { label: "Bell", target: "Notifications" },
      { label: "+", target: "AddProperty" },
      { label: "Ledger", target: "Ledger" },
      { label: "Next payout", target: "Settlements" },
      { label: "Invite", target: "InviteTenant" },
      { label: "Record", target: "RecordPayment" },
      { label: "Reminders", target: "Reminders" },
      { label: "Payouts", target: "Settlements" },
      { label: "Dispute row", target: "Dispute" },
      { label: "Late row", target: "UnitDetail" },
      { label: "Unit row", target: "UnitDetail" },
      { label: "Invite row", target: "TenantInvites" },
    ],
  },
  {
    name: "Properties",
    navigator: "UnitsStack",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      {
        screenNumber: 112,
        title: "Properties",
        designFile: "Properties.dc.html",
      },
    ],
    exits: [
      { label: "+ Add", target: "AddProperty" },
      { label: "Property card", target: "PropertyDetail" },
      { label: "Fill your 3 vacant units", target: "InviteTenant" },
    ],
  },
  {
    name: "AddProperty",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      {
        screenNumber: 113,
        title: "Add property",
        designFile: "AddProperty.dc.html",
      },
    ],
    parameters: "param propertyId? for edit",
    exits: [
      { label: "Save property", target: "PropertyAdded", note: "add" },
      {
        label: "Save property",
        target: "PropertyDetail",
        note: "edit: back to the property",
      },
    ],
  },
  {
    name: "PropertyAdded",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      {
        screenNumber: 114,
        title: "Property added",
        designFile: "PropertyAdded.dc.html",
      },
    ],
    exits: [
      { label: "Invite tenants", target: "InviteTenant" },
      { label: "Go to properties", target: "PropertyDetail" },
    ],
  },
  {
    name: "PropertyDetail",
    navigator: "UnitsStack",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      {
        screenNumber: 115,
        title: "Property",
        designFile: "PropertyDetail.dc.html",
      },
    ],
    exits: [
      { label: "Pencil", target: "AddProperty", note: "edit" },
      { label: "Add unit", target: "AddUnit" },
      { label: "Invites", target: "TenantInvites" },
      { label: "Reminders", target: "Reminders" },
      { label: "See the schedule", target: "Reminders" },
      { label: "Caretaker tile", target: "Caretakers" },
      { label: "Caretaker card", target: "Caretakers" },
      { label: "Occupied unit", target: "UnitDetail" },
      { label: "Vacant unit", target: "InviteTenant" },
    ],
  },
  {
    name: "AddUnit",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      { screenNumber: 116, title: "Add unit", designFile: "AddUnit.dc.html" },
    ],
    parameters: "param unitId",
    exits: [{ label: "Save unit", target: "UnitAdded" }],
  },
  {
    name: "UnitAdded",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "portfolio",
    designScreens: [
      {
        screenNumber: 117,
        title: "Unit added",
        designFile: "UnitAdded.dc.html",
      },
    ],
    exits: [
      { label: "Invite a tenant", target: "InviteTenant" },
      { label: "Back to {Property}", target: "PropertyDetail" },
    ],
  },
  {
    name: "UnitDetail",
    navigator: "UnitsStack",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 118,
        title: "Unit and tenant ledger",
        designFile: "UnitDetail.dc.html",
      },
    ],
    exits: [
      { label: "Reminder row", target: "Reminders" },
      { label: "+ Record a cash payment", target: "RecordPayment" },
      { label: "Full ledger", target: "Ledger" },
      { label: "Propose new terms", target: "ProposeTerms" },
      { label: "End tenancy", target: "EndTenancy" },
      { label: "Call", target: null, note: "phone apps" },
      { label: "WhatsApp", target: null, note: "phone apps" },
      { label: "More", target: "UnitMoreMenu", note: "menu" },
    ],
  },
  {
    name: "InviteTenant",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 119,
        title: "Invite a tenant",
        designFile: "InviteTenant.dc.html",
      },
    ],
    parameters: "param unitId?",
    exits: [{ label: "Send invite", target: "TenantInvited" }],
  },
  {
    name: "TenantInvited",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 120,
        title: "Tenant invited",
        designFile: "TenantInvited.dc.html",
      },
    ],
    exits: [
      { label: "See invites", target: "TenantInvites" },
      { label: "Back to {Property}", target: "PropertyDetail" },
    ],
  },
  {
    name: "TenantInvites",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 121,
        title: "Tenant invites",
        designFile: "TenantInvites.dc.html",
      },
    ],
    exits: [{ label: "+ Invite a tenant", target: "InviteTenant" }],
  },
  {
    name: "ProposeTerms",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 122,
        title: "Propose new terms",
        designFile: "ProposeTerms.dc.html",
      },
    ],
    parameters: "param tenancyId",
    exits: [{ label: "Send to {name}", target: "TermsSent" }],
  },
  {
    name: "TermsSent",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 123,
        title: "Terms sent",
        designFile: "TermsSent.dc.html",
      },
    ],
    exits: [{ label: "Back to {Unit}", target: "UnitDetail" }],
  },
  {
    name: "EndTenancy",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 124,
        title: "End tenancy",
        designFile: "EndTenancy.dc.html",
      },
    ],
    parameters: "param tenancyId",
    exits: [{ label: "End tenancy", target: "TenancyEnding" }],
  },
  {
    name: "TenancyEnding",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 125,
        title: "Tenancy ending",
        designFile: "TenancyEnded.dc.html",
      },
    ],
    exits: [{ label: "Back to {Property}", target: "PropertyDetail" }],
  },
  {
    name: "Reminders",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "reminders",
    designScreens: [
      {
        screenNumber: 126,
        title: "Automatic reminders",
        designFile: "AutoReminders.dc.html",
      },
    ],
    exits: [{ label: "Save schedule", target: "RemindersSaved" }],
  },
  {
    name: "RemindersSaved",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "reminders",
    designScreens: [
      {
        screenNumber: 127,
        title: "Schedule saved",
        designFile: "RemindersSaved.dc.html",
      },
    ],
    exits: [{ label: "Done", target: "Dashboard" }],
  },
  {
    name: "Ledger",
    navigator: "LedgerStack",
    kind: "screen",
    featureFolder: "ledger",
    designScreens: [
      { screenNumber: 128, title: "Ledger", designFile: "Ledger.dc.html" },
    ],
    exits: [
      { label: "Row", target: "Receipt", note: "payment row" },
      {
        label: "Row",
        target: "EntrySheet",
        note: "non-payment row: entry sheet",
      },
      {
        label: "Export",
        target: "ExportSheet",
        note: "export sheet, which leads to 135",
      },
      { label: "+ Record cash", target: "RecordPayment" },
    ],
  },
  {
    name: "Receipt",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "ledger",
    designScreens: [
      {
        screenNumber: 129,
        title: "Payment received",
        designFile: "LandlordReceipt.dc.html",
      },
    ],
    parameters: "param reference",
    exits: [
      { label: "Report", target: "Dispute" },
      {
        label: "Report",
        target: "SupportChat",
        note: "or support chat on 146",
      },
      { label: "Share", target: null, note: "share sheet" },
      { label: "PDF", target: null, note: "share sheet" },
    ],
  },
  {
    name: "RecordPayment",
    navigator: "LedgerStack",
    kind: "screen",
    featureFolder: "ledger",
    designScreens: [
      {
        screenNumber: 130,
        title: "Record an off-app payment",
        designFile: "RecordPayment.dc.html",
      },
    ],
    parameters: "params tenancyId?, chargeId?",
    exits: [
      {
        label: "Send to {name} to confirm",
        target: null,
        note: "waiting state, in place",
      },
      { label: "Done", target: "Dashboard" },
    ],
  },
  {
    name: "Dispute",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 131,
        title: "Payment dispute",
        designFile: "LandlordDispute.dc.html",
      },
    ],
    parameters: "param disputeId",
    exits: [{ label: "Send response", target: "DisputeResolved" }],
  },
  {
    name: "DisputeResolved",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 132,
        title: "Dispute resolved",
        designFile: "DisputeResolved.dc.html",
      },
    ],
    parameters: "param outcome",
    exits: [{ label: "Back to ledger", target: "Ledger" }],
  },
  {
    name: "PayoutAccount",
    navigator: "AccountStack",
    kind: "screen",
    featureFolder: "payout",
    designScreens: [
      {
        screenNumber: 133,
        title: "Payout account",
        designFile: "Payout.dc.html",
      },
    ],
    exits: [
      { label: "Settlements", target: "Settlements" },
      {
        label: "Change payout account",
        target: "PinSheet",
        note: "edit state in place, then PIN sheet, then 134",
      },
      {
        label: "Tenant app",
        target: null,
        note: "tenant navigator (Tenant app)",
      },
      { label: "Estate console", target: null, note: "browser" },
    ],
  },
  {
    name: "PayoutChanged",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "payout",
    designScreens: [
      {
        screenNumber: 134,
        title: "Payout account updated",
        designFile: "PayoutChanged.dc.html",
      },
    ],
    exits: [{ label: "Done", target: "Dashboard" }],
  },
  {
    name: "Settlements",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "payout",
    designScreens: [
      {
        screenNumber: 135,
        title: "Settlements",
        designFile: "Settlements.dc.html",
      },
    ],
    exits: [{ label: "Download statement", target: null, note: "share sheet" }],
  },
  {
    name: "Notifications",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "notifications",
    designScreens: [
      {
        screenNumber: 136,
        title: "Notifications",
        designFile: "LandlordNotifications.dc.html",
      },
    ],
    exits: [
      { label: "Settings", target: "NotificationSettings" },
      { label: "Item", target: "Receipt", note: "depends on the notification" },
      { label: "Item", target: "Dispute", note: "depends on the notification" },
      {
        label: "Item",
        target: "Reminders",
        note: "depends on the notification",
      },
      {
        label: "Item",
        target: "UnitDetail",
        note: "depends on the notification",
      },
      { label: "Item", target: "Ledger", note: "depends on the notification" },
    ],
  },
  {
    name: "Account",
    navigator: "AccountStack",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 137,
        title: "Landlord account",
        designFile: "LandlordAccount.dc.html",
      },
    ],
    exits: [
      { label: "Edit", target: "Profile" },
      { label: "Payout account", target: "PayoutAccount", note: "row" },
      { label: "Row", target: "Settlements", note: "settlements row" },
      { label: "Row", target: "Reminders", note: "reminders row" },
      { label: "Tenant invites", target: "TenantInvites", note: "row" },
      { label: "Row", target: "Caretakers", note: "caretakers row" },
      { label: "Settings", target: "Settings", note: "row" },
    ],
  },
  {
    name: "Caretakers",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "team",
    designScreens: [
      {
        screenNumber: 138,
        title: "Caretakers",
        designFile: "Caretakers.dc.html",
      },
    ],
    exits: [
      { label: "Send caretaker invite", target: "CaretakerInvited" },
      { label: "Row", target: "CaretakerManageSheet", note: "manage sheet" },
    ],
  },
  {
    name: "CaretakerInvited",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "team",
    designScreens: [
      {
        screenNumber: 139,
        title: "Caretaker invited",
        designFile: "CaretakerAdded.dc.html",
      },
    ],
    exits: [{ label: "Back to account", target: "Account" }],
  },
  {
    name: "Profile",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 140,
        title: "Profile",
        designFile: "LandlordEditProfile.dc.html",
      },
    ],
    exits: [{ label: "Save changes", target: "ProfileSaved" }],
  },
  {
    name: "ProfileSaved",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 141,
        title: "Landlord profile saved",
        designFile: "LandlordProfileSaved.dc.html",
      },
    ],
    exits: [{ label: "Back to account", target: "Account" }],
  },
  {
    name: "Settings",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 142,
        title: "Settings",
        designFile: "LandlordSettings.dc.html",
      },
    ],
    exits: [
      {
        label: "Row",
        target: "NotificationSettings",
        note: "notifications row",
      },
      { label: "Row", target: "ChangePassword", note: "change password row" },
      { label: "Row", target: "Help", note: "help and support row" },
      { label: "Row", target: "PrivacyPolicy", note: "privacy policy row" },
      { label: "Row", target: "Terms", note: "terms and conditions row" },
      { label: "Sign out", target: "SignOutSheet", note: "row" },
    ],
  },
  {
    name: "NotificationSettings",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "notifications",
    designScreens: [
      {
        screenNumber: 143,
        title: "Landlord notifications",
        designFile: "LandlordNotifSettings.dc.html",
      },
    ],
    exits: [],
  },
  {
    name: "ChangePassword",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 144,
        title: "Change password",
        designFile: "LandlordChangePassword.dc.html",
      },
    ],
    exits: [
      { label: "Forgot it?", target: "ResetPassword" },
      {
        label: "Update password",
        target: "PinSheet",
        note: "PIN sheet, then 145",
      },
    ],
  },
  {
    name: "PasswordChanged",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 145,
        title: "Landlord password changed",
        designFile: "LandlordPasswordChanged.dc.html",
      },
    ],
    exits: [{ label: "Back to settings", target: "Settings" }],
  },
  {
    name: "Help",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 146,
        title: "Help & support",
        designFile: "LandlordHelp.dc.html",
      },
    ],
    exits: [
      { label: "Tile", target: "SupportChat", note: "chat view" },
      { label: "Tile", target: null, note: "system dialler" },
      { label: "Row", target: "HelpArticle", note: "article view" },
    ],
  },
  {
    name: "PrivacyPolicy",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 147,
        title: "Privacy policy",
        designFile: "LandlordPrivacyPolicy.dc.html",
      },
    ],
    exits: [{ label: "Questions? Contact support", target: "Help" }],
  },
  {
    name: "Terms",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 148,
        title: "Terms & conditions",
        designFile: "LandlordTerms.dc.html",
      },
    ],
    exits: [{ label: "Questions? Contact support", target: "Help" }],
  },
  {
    name: "SignOutSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "account",
    designScreens: [
      {
        screenNumber: 149,
        title: "Sign out",
        designFile: "LandlordSignOut.dc.html",
      },
    ],
    exits: [
      { label: "Stay signed in", target: "Settings" },
      { label: "Sign out", target: "SignIn" },
    ],
  },
  {
    name: "NewDeviceCode",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "New-device code step after sign in; uses the layout of 105.",
    exits: [
      { label: "Code verified", target: "Dashboard", note: "through the gate" },
    ],
  },
  {
    name: "CreatePin",
    navigator: "RegistrationStack",
    kind: "screen",
    featureFolder: "registration",
    designScreens: [],
    notDesignedNote: "PIN creation step between 106 and 107.",
    exits: [{ label: "PIN created", target: "Kyc" }],
  },
  {
    name: "HelpArticle",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [],
    notDesignedNote: "Article view opened from the rows of 146.",
    exits: [],
  },
  {
    name: "Licences",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [],
    notDesignedNote:
      'Open-source licences (`GET /auth/legal/LICENCES`) opened from "Licences" in the footer of 146.',
    exits: [],
  },
  {
    name: "YourData",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [],
    notDesignedNote:
      "Copy of your data and account closure (platform section 7.2), opened from a row on 142. No landlord artboard: 147 section 6 sends these through support.",
    exits: [{ label: "Account closed", target: "SignIn" }],
  },
  {
    name: "SupportChat",
    navigator: "Root",
    group: "Flow",
    kind: "screen",
    featureFolder: "account",
    designScreens: [],
    notDesignedNote:
      'Chat view opened from the tiles of 146 and from "Report" on 129.',
    exits: [],
  },
  {
    name: "InviteCodeEntry",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote: "Sheet over 100.",
    exits: [],
  },
  {
    name: "PinSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "payout",
    designScreens: [],
    notDesignedNote: "PIN confirmation sheet used by 133 and 144.",
    exits: [
      {
        label: "PIN confirmed",
        target: "PayoutChanged",
        note: 'opened from 133 "Change payout account"',
      },
      {
        label: "PIN confirmed",
        target: "PasswordChanged",
        note: 'opened from 144 "Update password"',
      },
    ],
  },
  {
    name: "BankPickerSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "payout",
    designScreens: [],
    notDesignedNote: "Bank picker sheet.",
    exits: [],
  },
  {
    name: "ListPickerSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote:
      "List picker for ownership, unit type, LGA, state, DisCo, unit, tenant, charge.",
    exits: [],
  },
  {
    name: "DatePickerSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote: "Date picker sheet.",
    exits: [],
  },
  {
    name: "ExportSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "ledger",
    designScreens: [],
    notDesignedNote: 'Export sheet opened from "Export" on 128.',
    exits: [
      {
        label: "Settlements",
        target: "Settlements",
        note: '128 "Export" → export sheet (→ 135)',
      },
    ],
  },
  {
    name: "EntrySheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "ledger",
    designScreens: [],
    notDesignedNote: "Entry sheet for non-payment ledger rows.",
    exits: [],
  },
  {
    name: "AddDeductionSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote: "Add deduction sheet.",
    exits: [],
  },
  {
    name: "UnitMoreMenu",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote: "More menu opened from 118.",
    exits: [{ label: "Edit unit details", target: "AddUnit" }],
  },
  {
    name: "CounterProposalSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote: "Counter-proposal sheet for terms the tenant countered.",
    exits: [{ label: "Suggest again", target: "ProposeTerms" }],
  },
  {
    name: "CaretakerManageSheet",
    navigator: "Root",
    group: "Sheets",
    kind: "sheet",
    featureFolder: "team",
    designScreens: [],
    notDesignedNote: "Caretaker manage sheet opened from a row on 138.",
    exits: [],
  },
  {
    name: "Splash",
    navigator: "Root",
    group: "Boot",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "Shown while the session is restored (SYSTEM_DESIGN 3.1, Resolving): the brand mark on Paper.",
    exits: [
      { label: "No session", target: "SignIn" },
      { label: "Session, PIN missing", target: "CreatePin" },
      { label: "Session, identity not verified", target: "Kyc" },
      { label: "Session ready", target: "Dashboard" },
    ],
  },
  {
    name: "ForceUpdate",
    navigator: "Root",
    group: "Boot",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "Update Gatepass: the build is below the minimum supported version (platform SYSTEM_DESIGN section 3, 426 APP_UPDATE_REQUIRED). Shown alone, whatever the session.",
    exits: [{ label: "Update", target: null, note: "app store" }],
  },
  {
    name: "NoLandlordAccess",
    navigator: "Root",
    group: "Boot",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "A signed-in account without a landlord or caretaker membership (TICKETS LND-121).",
    exits: [
      { label: "Resident", target: null, note: "Tenant app" },
      { label: "Sign out", target: "SignIn" },
    ],
  },
] as const satisfies readonly DesignRouteDefinition[];

export type LandlordRouteName = DesignRouteName<typeof landlordRoutes>;

export const landlordExitTargetsAreRegistered: UnregisteredExitTargets<
  typeof landlordRoutes
> = true;
