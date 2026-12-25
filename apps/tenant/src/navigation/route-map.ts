/**
 * Tenant app navigation map, transcribed from
 * docs/01-tenant-app/ARCHITECTURE.md sections 2, 4 and 5.
 */
import type {
  DesignNavigatorDefinition,
  DesignRouteDefinition,
  DesignRouteName,
  UnregisteredExitTargets,
} from "@gatepass/mobile-shell";

export const tenantNavigators = [
  { name: "Root", type: "stack", parent: null },
  { name: "AuthStack", type: "stack", parent: "Root" },
  { name: "OnboardingStack", type: "stack", parent: "Root" },
  { name: "AppStack", type: "stack", parent: "Root" },
  { name: "MainTabs", type: "tabs", parent: "AppStack" },
  { name: "MeStack", type: "stack", parent: "MainTabs", tabLabel: "Me" },
] as const satisfies readonly DesignNavigatorDefinition[];

export const tenantRoutes = [
  {
    name: "Boot",
    navigator: "Root",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      { screenNumber: 1, title: "Splash", designFile: "Splash.dc.html" },
    ],
    exits: [
      {
        label: "Continue",
        target: "SignIn",
        note: "signed out, returning user",
      },
      { label: "Continue", target: "Welcome", note: "first launch" },
      {
        label: "Auto",
        target: "AppLock",
        note: "session exists: lock overlay over AppStack",
      },
      {
        label: "Continue",
        target: "CreatePin",
        note: "signed in, not yet home, no PIN set: OnboardingStack",
      },
      {
        label: "Continue",
        target: "InviteReview",
        note: "signed in, not yet home, PIN set, a tenancy is INVITED: OnboardingStack",
      },
      {
        label: "Continue",
        target: "FirstPass",
        note: "signed in, not yet home, PIN set, no invited tenancy: OnboardingStack",
      },
    ],
  },
  {
    name: "SignIn",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      { screenNumber: 2, title: "Sign in", designFile: "SignIn.dc.html" },
    ],
    exits: [
      { label: "Sign in", target: "Home", note: "known device" },
      {
        label: "Sign in",
        target: "NewDeviceOtp",
        note: "login returns a new-device challenge",
      },
      { label: "Forgot password?", target: "ResetPassword" },
      { label: "Join with your invite", target: "JoinInvite" },
      {
        label: "Landlord",
        target: null,
        note: "landlord sign-in (Landlord app navigator or deep link)",
      },
    ],
  },
  {
    name: "NewDeviceOtp",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 3,
        title: "Confirm it's you",
        designFile: "NewDevice.dc.html",
      },
    ],
    exits: [
      { label: "Verify and continue", target: "Home", note: "PIN already set" },
      {
        label: "Verify and continue",
        target: "CreatePin",
        note: "when no PIN",
      },
    ],
  },
  {
    name: "AppLock",
    navigator: "Root",
    kind: "overlay",
    featureFolder: "auth",
    designScreens: [
      { screenNumber: 4, title: "Unlock", designFile: "AppLock.dc.html" },
    ],
    exits: [
      {
        label: "Unlock",
        target: "Home",
        note: "the route underneath (default Home)",
      },
      {
        label: "Use password",
        target: "SignIn",
        note: "password prompt: the SignIn screen in unlock mode",
      },
      { label: "Not you? Sign out", target: "SignIn" },
    ],
  },
  {
    name: "ResetPassword",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 5,
        title: "Reset password",
        designFile: "ForgotPassword.dc.html",
      },
    ],
    parameters: "steps phone, code, password",
    exits: [
      { label: "Send code", target: null, note: "in place: step 2 (code)" },
      { label: "Continue", target: null, note: "in place: step 3 (password)" },
      { label: "Save password", target: "ResetPasswordDone" },
    ],
  },
  {
    name: "ResetPasswordDone",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [
      {
        screenNumber: 6,
        title: "Password reset",
        designFile: "ResetSuccess.dc.html",
      },
    ],
    exits: [{ label: "Sign in", target: "SignIn" }],
  },
  {
    name: "JoinInvite",
    navigator: "AuthStack",
    alsoRegisteredIn: ["AppStack"],
    kind: "screen",
    featureFolder: "invite",
    designScreens: [
      {
        screenNumber: 7,
        title: "Join with an invite",
        designFile: "SignUpRole.dc.html",
      },
    ],
    exits: [
      { label: "Accept invite", target: "SignupPhone", note: "new user" },
      {
        label: "Accept invite",
        target: "InviteReview",
        note: "signed-in user",
      },
      {
        label: "Accept invite",
        target: null,
        note: "landlord invite: landlord sign-up in the Landlord app",
      },
      { label: "No invite yet?", target: "NoInvite" },
      {
        label: "Register your estate",
        target: null,
        note: "opens the browser",
      },
    ],
  },
  {
    name: "NoInvite",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "invite",
    designScreens: [
      {
        screenNumber: 8,
        title: "No invite yet?",
        designFile: "LinkLandlord.dc.html",
      },
    ],
    exits: [
      {
        label: "Send on WhatsApp",
        target: "InviteRequestSent",
        note: "opens WhatsApp, then InviteRequestSent",
      },
    ],
  },
  {
    name: "InviteRequestSent",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "invite",
    designScreens: [
      {
        screenNumber: 9,
        title: "Request sent",
        designFile: "InviteRequested.dc.html",
      },
    ],
    exits: [
      { label: "Enter a code", target: "JoinInvite" },
      { label: "Back to start", target: "Welcome" },
    ],
  },
  {
    name: "Welcome",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 10,
        title: "Welcome and sign in",
        designFile: "Onboarding.dc.html",
      },
    ],
    exits: [
      { label: "I have an invite", target: "JoinInvite" },
      { label: "Sign in", target: "SignIn" },
      {
        label: "Gate mode",
        target: null,
        note: "leaves this app: Guard app or its store page",
      },
      { label: "No invite yet? Ask your landlord", target: "NoInvite" },
    ],
  },
  {
    name: "SignupPhone",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 10,
        title: "Welcome and sign in",
        designFile: "Onboarding.dc.html",
      },
    ],
    exits: [{ label: "Send code", target: "SignupOtp" }],
  },
  {
    name: "SignupOtp",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 10,
        title: "Welcome and sign in",
        designFile: "Onboarding.dc.html",
      },
    ],
    exits: [{ label: "Verify", target: "CreatePassword" }],
  },
  {
    name: "CreatePassword",
    navigator: "AuthStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 11,
        title: "Create a password",
        designFile: "CreatePassword.dc.html",
      },
    ],
    exits: [
      {
        label: "Continue",
        target: "CreatePin",
        note: "CreatePin is not designed; it continues to NotifPermission",
      },
      { label: "Terms", target: "LegalDocument" },
      { label: "Privacy notice", target: "LegalDocument" },
    ],
  },
  {
    name: "NotifPermission",
    navigator: "OnboardingStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 12,
        title: "Allow notifications",
        designFile: "NotifPermission.dc.html",
      },
    ],
    exits: [
      { label: "Allow notifications", target: "InviteReview", note: "tenant" },
      {
        label: "Allow notifications",
        target: "Home",
        note: "household member",
      },
      { label: "Maybe later", target: "InviteReview", note: "tenant" },
      { label: "Maybe later", target: "Home", note: "household member" },
    ],
  },
  {
    name: "InviteReview",
    navigator: "OnboardingStack",
    alsoRegisteredIn: ["AppStack"],
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 13,
        title: "Review your tenancy invite",
        designFile: "InviteReview.dc.html",
      },
    ],
    exits: [
      { label: "Confirm tenancy", target: "TenancyLinked" },
      {
        label: "Something's wrong? Suggest a change",
        target: "TermsChange",
        note: "invite mode",
      },
    ],
  },
  {
    name: "TenancyLinked",
    navigator: "OnboardingStack",
    alsoRegisteredIn: ["AppStack"],
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 14,
        title: "Tenancy linked",
        designFile: "TenancyLinked.dc.html",
      },
    ],
    exits: [
      { label: "Make my first pass", target: "FirstPass" },
      { label: "Go to home", target: "Home" },
    ],
  },
  {
    name: "FirstPass",
    navigator: "OnboardingStack",
    kind: "screen",
    featureFolder: "onboarding",
    designScreens: [
      {
        screenNumber: 15,
        title: "Create your first pass",
        designFile: "FirstRun.dc.html",
      },
    ],
    exits: [
      {
        label: "Make a real pass",
        target: "NewPass",
        note: "Home with NewPass open",
      },
      { label: "Skip", target: "Home" },
    ],
  },
  {
    name: "Home",
    navigator: "MainTabs",
    kind: "screen",
    featureFolder: "home",
    designScreens: [
      { screenNumber: 16, title: "Tenant home", designFile: "Main.dc.html" },
      { screenNumber: 30, title: "No internet", designFile: "Offline.dc.html" },
    ],
    tabLabel: "Home",
    exits: [
      { label: "Avatar", target: "Me" },
      { label: "Bell", target: "Notifications" },
      { label: "Estate notice", target: "Notifications" },
      { label: "Approval card", target: "WalkInRequest" },
      { label: "Tenancy ›", target: "Tenancy" },
      { label: "Pay rent", target: "PayRent" },
      { label: "New pass", target: "NewPass", note: "quick action" },
      { label: "Event", target: "EventPass", note: "quick action" },
      { label: "Power", target: "Power", note: "quick action" },
      { label: "Bills", target: "Bills", note: "quick action" },
      { label: "Visitors stat", target: "Passes" },
      { label: "Power stat", target: "Power" },
      { label: "Bills stat", target: "Bills" },
      { label: "All passes", target: "Passes" },
      {
        label: "Expected row",
        target: "PassDetail",
        note: "guest or delivery pass",
      },
      { label: "Expected row", target: "StaffPass", note: "staff pass" },
      { label: "See all", target: "Payments" },
      { label: "Payment row", target: "Power", note: "power token row" },
      { label: "Payment row", target: "Receipt", note: "any other payment" },
      { label: "Unit chip", target: "UnitSwitcherSheet" },
      {
        label: "+ Make a pass offline",
        target: "NewPass",
        note: "offline variant (30)",
      },
      {
        label: "Try again",
        target: null,
        note: "offline variant (30): re-checks connectivity, Home online in place",
      },
    ],
  },
  {
    name: "Passes",
    navigator: "MainTabs",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      { screenNumber: 17, title: "Passes", designFile: "Passes.dc.html" },
      {
        screenNumber: 18,
        title: "Passes (empty)",
        designFile: "PassesEmpty.dc.html",
      },
    ],
    tabLabel: "Passes",
    exits: [
      { label: "Visit log", target: "VisitLog" },
      { label: "Row", target: "PassDetail", note: "guest or delivery pass" },
      { label: "Row", target: "StaffPass", note: "staff pass" },
      { label: "Row", target: "EventLive", note: "event pass" },
      { label: "Row", target: "VisitLog", note: "past pass with a visit" },
      {
        label: "Set up a recurring staff pass",
        target: "StaffPass",
        note: "create",
      },
      { label: "Floating action button", target: "NewPass" },
      { label: "+ Make a pass", target: "NewPass", note: "empty state (18)" },
      {
        label: "Set up a pass for your cleaner or driver",
        target: "StaffPass",
        note: "empty state (18): create",
      },
    ],
  },
  {
    name: "NewPass",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "passes",
    designScreens: [
      { screenNumber: 19, title: "New pass", designFile: "NewPass.dc.html" },
    ],
    parameters: "params type?, passId? for edit",
    exits: [
      { label: "Share pass", target: "PassShare", note: "guest, delivery" },
      { label: "Share pass", target: "StaffPass", note: "staff type: create" },
      { label: "Share pass", target: "EventPass", note: "event type" },
      { label: "Change", target: "WhenSheet" },
      { label: "Hosting a party? Make an event pass", target: "EventPass" },
      {
        label: "Scrim / X",
        target: null,
        note: "dismisses to the previous screen",
      },
    ],
  },
  {
    name: "PassShare",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 20,
        title: "Pass ready to share",
        designFile: "PassShare.dc.html",
      },
    ],
    parameters: "param passId or clientRef",
    exits: [
      { label: "Done", target: "Home" },
      {
        label: "Share buttons",
        target: null,
        note: "opens the OS share targets",
      },
      {
        label: "Preview what Kemi sees",
        target: "GuestWebPass",
        note: "in-app browser (21)",
      },
      { label: "Edit time", target: "WhenSheet" },
      { label: "Revoke pass", target: "PassCancelled" },
    ],
  },
  {
    name: "GuestWebPass",
    navigator: "AppStack",
    group: "Pushed",
    kind: "external",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 21,
        title: "Guest web pass",
        designFile: "VisitorPass.dc.html",
      },
    ],
    exits: [
      { label: "Browser close", target: "PassShare" },
      { label: "Call host", target: null, note: "opens the system dialler" },
      { label: "Directions", target: null, note: "opens maps" },
    ],
  },
  {
    name: "PassDetail",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 22,
        title: "Pass detail",
        designFile: "PassDetail.dc.html",
      },
    ],
    parameters: "param passId, ask?",
    exits: [
      { label: "+1 hour", target: null, note: "in place" },
      { label: "Edit", target: "NewPass", note: "edit" },
      { label: "Share", target: "PassShare" },
      { label: "Revoke pass", target: "PassCancelled" },
      { label: "Undo", target: null, note: "in place" },
    ],
  },
  {
    name: "PassCancelled",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 23,
        title: "Pass revoked",
        designFile: "PassRevoked.dc.html",
      },
    ],
    parameters: "params passId, variant: pass or event",
    exits: [
      { label: "Back to passes", target: "Passes" },
      { label: "Message Kemi", target: null, note: "opens the OS share sheet" },
    ],
  },
  {
    name: "StaffPass",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 24,
        title: "Recurring staff pass",
        designFile: "StaffPass.dc.html",
      },
    ],
    parameters: "param passId?; none = create",
    exits: [
      { label: "Create", target: "PassShare" },
      {
        label: "End staff pass",
        target: "Passes",
        note: "after the confirm sheet",
      },
    ],
  },
  {
    name: "EventPass",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 25,
        title: "Event pass",
        designFile: "EventPass.dc.html",
      },
    ],
    exits: [
      { label: "Create event pass", target: "EventLive" },
      { label: "Guest list", target: "EventGuestList", note: "row" },
    ],
  },
  {
    name: "EventLive",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [
      {
        screenNumber: 26,
        title: "Event arrivals",
        designFile: "EventLive.dc.html",
      },
    ],
    parameters: "param passId",
    exits: [
      { label: "+5", target: null, note: "in place" },
      { label: "Share", target: "PassShare" },
      {
        label: "End",
        target: "PassCancelled",
        note: "after confirm; event variant",
      },
    ],
  },
  {
    name: "WalkInRequest",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "gate",
    designScreens: [
      {
        screenNumber: 27,
        title: "Walk-in approval on lock screen",
        designFile: "Approval.dc.html",
      },
    ],
    parameters: "param requestId",
    exits: [
      { label: "Let in", target: null, note: "in place, answered state" },
      { label: "Decline", target: null, note: "in place, answered state" },
      {
        label: "Open Gatepass",
        target: "WalkInRequest",
        note: "from the OS notification, after unlock: WalkInRequest or Home",
      },
      {
        label: "Open Gatepass",
        target: "Home",
        note: "from the OS notification, after unlock: WalkInRequest or Home",
      },
      {
        label: "Notification tap",
        target: "WalkInRequest",
        note: "from the OS notification, after unlock: WalkInRequest or Home",
      },
      {
        label: "Notification tap",
        target: "Home",
        note: "from the OS notification, after unlock: WalkInRequest or Home",
      },
    ],
  },
  {
    name: "VisitLog",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "gate",
    designScreens: [
      { screenNumber: 28, title: "Visit log", designFile: "VisitLog.dc.html" },
    ],
    exits: [
      { label: "Filters", target: null, note: "in place" },
      {
        label: "Download",
        target: null,
        note: "format sheet, then the OS share sheet",
      },
    ],
  },
  {
    name: "Notifications",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "notifications",
    designScreens: [
      {
        screenNumber: 29,
        title: "Notifications",
        designFile: "Notifications.dc.html",
      },
    ],
    exits: [
      { label: "Card", target: "PassDetail", note: "arrival card" },
      { label: "Card", target: "VisitLog", note: "walk-in recap" },
      { label: "Card", target: "PayRent", note: "Pay rent" },
      { label: "Card", target: "ConfirmCash", note: "confirm a payment card" },
      { label: "Card", target: "Power", note: "Token delivered" },
      { label: "Card", target: "TermsChange", note: "Review" },
      { label: "Card", target: "Tenancy", note: "payout-account card" },
      { label: "Mark all read", target: null, note: "in place" },
    ],
  },
  {
    name: "Tenancy",
    navigator: "MeStack",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 31,
        title: "Tenancy card",
        designFile: "Tenancy.dc.html",
      },
    ],
    exits: [
      { label: "Review", target: "TermsChange" },
      { label: "Agreement", target: "AgreementViewer" },
      { label: "Rent ledger", target: "Payments", note: "Rent filter" },
      {
        label: "Message icon",
        target: null,
        note: "action sheet: WhatsApp or call",
      },
    ],
  },
  {
    name: "TermsChange",
    navigator: "AppStack",
    alsoRegisteredIn: ["OnboardingStack"],
    group: "Pushed",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 32,
        title: "New terms proposed",
        designFile: "TermsChange.dc.html",
      },
    ],
    parameters: "params proposalId or inviteId for invite mode",
    exits: [
      { label: "Accept", target: "TermsAccepted" },
      {
        label: "Negotiate",
        target: null,
        note: "in place: opens the counter-offer form",
      },
      {
        label: "Send counter-offer",
        target: "TermsAccepted",
        note: "variant counterSent",
      },
    ],
  },
  {
    name: "TermsAccepted",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [
      {
        screenNumber: 33,
        title: "Terms accepted",
        designFile: "TermsAccepted.dc.html",
      },
    ],
    parameters: "param variant: accepted or counterSent",
    exits: [
      { label: "View tenancy", target: "Tenancy" },
      { label: "Pay 2027 rent now", target: "PayRent" },
    ],
  },
  {
    name: "Bills",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      { screenNumber: 34, title: "Bills hub", designFile: "Bills.dc.html" },
    ],
    exits: [
      { label: "Pay all bills", target: "PayRent" },
      { label: "Bill row", target: "PayRent" },
      { label: "Electricity row", target: "Power" },
      { label: "Join the waitlist", target: null, note: "in place" },
    ],
  },
  {
    name: "PayRent",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      { screenNumber: 35, title: "Pay rent", designFile: "PayRent.dc.html" },
    ],
    parameters: "param chargeIds?",
    exits: [
      { label: "Pay ₦…", target: "TransferPending", note: "bank transfer" },
      { label: "Pay ₦…", target: "PaymentAuth", note: "USSD, wallet" },
    ],
  },
  {
    name: "PaymentAuth",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 36,
        title: "Confirm payment",
        designFile: "PaymentAuth.dc.html",
      },
    ],
    parameters: "params: purpose, amount, payee, method line",
    exits: [
      { label: "Pay ₦…", target: "PaymentSuccess", note: "wallet" },
      { label: "Pay ₦…", target: "UssdPending", note: "USSD" },
      {
        label: "Pay ₦…",
        target: "PowerPurchase",
        note: "power: power watcher",
      },
      {
        label: "Confirm",
        target: "PasswordChanged",
        note: "password change title variant, opened from ChangePassword",
      },
      {
        label: "Dismiss",
        target: null,
        note: "returns to the previous screen",
      },
    ],
  },
  {
    name: "TransferPending",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 37,
        title: "Bank transfer pending",
        designFile: "Transfer.dc.html",
      },
    ],
    parameters: "param intentId",
    exits: [
      { label: "Auto", target: "PaymentSuccess", note: "payment settled" },
      { label: "Auto", target: "PaymentFailed", note: "payment failed" },
      {
        label: "Auto",
        target: "PowerPurchase",
        note: "power purchase paid by bank transfer",
      },
      { label: "I've sent the money", target: null, note: "check, in place" },
      { label: "Use another method", target: "PayRent" },
    ],
  },
  {
    name: "PaymentSuccess",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 38,
        title: "Rent paid receipt",
        designFile: "PaySuccess.dc.html",
      },
    ],
    parameters: "param intentId",
    exits: [
      {
        label: "Share receipt",
        target: null,
        note: "opens the OS share sheet",
      },
      { label: "Done", target: "Home" },
    ],
  },
  {
    name: "PaymentFailed",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 39,
        title: "Payment failed",
        designFile: "PaymentFailed.dc.html",
      },
    ],
    parameters: "param intentId",
    exits: [
      { label: "Pay by bank transfer", target: "TransferPending" },
      { label: "Choose another way to pay", target: "PayRent" },
      { label: "Get help", target: "SupportChat" },
    ],
  },
  {
    name: "Payments",
    navigator: "MainTabs",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 40,
        title: "Payment history",
        designFile: "History.dc.html",
      },
    ],
    tabLabel: "Payments",
    exits: [
      { label: "Row", target: "Receipt", note: "settled payment" },
      { label: "Row", target: "PowerPurchase", note: "power token" },
      {
        label: "Row",
        target: "TransferPending",
        note: "pending bank transfer: its pending screen",
      },
      {
        label: "Row",
        target: "UssdPending",
        note: "pending USSD payment: its pending screen",
      },
      { label: "Export", target: null, note: "export sheet, in place" },
    ],
  },
  {
    name: "Receipt",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [
      {
        screenNumber: 41,
        title: "Receipt",
        designFile: "ReceiptDetail.dc.html",
      },
    ],
    parameters: "param reference",
    exits: [
      { label: "Report", target: "Dispute" },
      { label: "Share", target: null, note: "opens the OS share sheet" },
      { label: "PDF", target: null, note: "opens the document viewer" },
      { label: "Reported strip", target: "DisputeSent", note: "status" },
    ],
  },
  {
    name: "Dispute",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 42,
        title: "Report a problem",
        designFile: "Dispute.dc.html",
      },
    ],
    parameters: "params subjectType, subjectId",
    exits: [{ label: "Send report", target: "DisputeSent" }],
  },
  {
    name: "DisputeSent",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 43,
        title: "Report sent",
        designFile: "DisputeSent.dc.html",
      },
    ],
    parameters: "param disputeId",
    exits: [
      { label: "Back to payments", target: "Payments" },
      { label: "Chat with support", target: "SupportChat" },
    ],
  },
  {
    name: "ConfirmCash",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 44,
        title: "Confirm a payment",
        designFile: "ConfirmCash.dc.html",
      },
    ],
    parameters: "param offAppPaymentId",
    exits: [
      { label: "Yes, I paid this", target: "CashConfirmed" },
      { label: "No, that's not right", target: "Dispute" },
    ],
  },
  {
    name: "CashConfirmed",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "disputes",
    designScreens: [
      {
        screenNumber: 45,
        title: "Payment confirmed",
        designFile: "CashConfirmed.dc.html",
      },
    ],
    exits: [{ label: "View ledger", target: "Payments" }],
  },
  {
    name: "Power",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "power",
    designScreens: [
      { screenNumber: 46, title: "Buy power", designFile: "Power.dc.html" },
    ],
    exits: [
      {
        label: "Pay ₦…",
        target: "PaymentMethodSheet",
        note: "then PaymentAuth, TransferPending or UssdPending, then PowerPurchase",
      },
      { label: "View", target: "PowerPurchase" },
      { label: "+ Add meter", target: "AddMeter" },
      { label: "Meter card", target: "MeterSwitcherSheet" },
    ],
  },
  {
    name: "PowerPurchase",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "power",
    designScreens: [
      { screenNumber: 46, title: "Buy power", designFile: "Power.dc.html" },
    ],
    parameters: "param purchaseId; states B, C, refunded",
    exits: [
      { label: "Go home, notify me", target: "Home" },
      { label: "Done", target: "Home" },
    ],
  },
  {
    name: "AddMeter",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "power",
    designScreens: [
      {
        screenNumber: 47,
        title: "Add a meter",
        designFile: "AddMeter.dc.html",
      },
    ],
    exits: [{ label: "Save meter", target: "Power" }],
  },
  {
    name: "Me",
    navigator: "MeStack",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 48,
        title: "Me and settings",
        designFile: "Profile.dc.html",
      },
    ],
    exits: [
      { label: "Gear", target: "Settings" },
      { label: "All settings", target: "Settings" },
      { label: "Identity card", target: "EditProfile" },
      { label: "Glance", target: "Household", note: "household glance" },
      { label: "Glance", target: "Passes", note: "Active passes" },
      { label: "Glance", target: "Tenancy", note: "Rent due" },
      { label: "Tenancy", target: "Tenancy", note: "row" },
      { label: "Household", target: "Household", note: "row" },
      { label: "Visit log", target: "VisitLog", note: "row" },
      { label: "Join another home", target: "JoinInvite", note: "row" },
      {
        label: "Download my data",
        target: "DataExportRequested",
        note: "after confirm",
      },
      { label: "Privacy", target: "Privacy" },
      { label: "Delete account", target: "DeleteAccount" },
      { label: "Sign out", target: "SignOutSheet" },
    ],
  },
  {
    name: "Settings",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      { screenNumber: 49, title: "Settings", designFile: "Settings.dc.html" },
    ],
    exits: [
      { label: "Personal details", target: "EditProfile", note: "row" },
      { label: "Phone number", target: "ChangePhone", note: "row" },
      { label: "Password & security", target: "Security", note: "row" },
      { label: "Household members", target: "Household", note: "row" },
      { label: "Tenancy", target: "Tenancy", note: "row" },
      { label: "Notifications", target: "NotificationSettings", note: "row" },
      { label: "Privacy & data", target: "Privacy", note: "row" },
      { label: "Help & support", target: "Help", note: "row" },
      { label: "Row", target: "LegalDocument", note: "legal document list" },
      { label: "Sign out", target: "SignOutSheet" },
    ],
  },
  {
    name: "EditProfile",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 50,
        title: "Personal details",
        designFile: "EditProfile.dc.html",
      },
    ],
    exits: [
      { label: "Save changes", target: "ProfileSaved" },
      {
        label: "Change photo",
        target: null,
        note: "opens the OS image picker",
      },
    ],
  },
  {
    name: "ProfileSaved",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 51,
        title: "Details saved",
        designFile: "ProfileSaved.dc.html",
      },
    ],
    exits: [{ label: "Back to settings", target: "Settings" }],
  },
  {
    name: "Security",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 52,
        title: "Password & security",
        designFile: "Security.dc.html",
      },
    ],
    exits: [
      { label: "Change password", target: "ChangePassword" },
      { label: "Change app PIN", target: "ChangePin" },
      {
        label: "Sign out",
        target: null,
        note: "device row: signs that device out, in place",
      },
    ],
  },
  {
    name: "ChangePassword",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 53,
        title: "Change password",
        designFile: "ChangePassword.dc.html",
      },
    ],
    exits: [
      {
        label: "Update password",
        target: "PaymentAuth",
        note: "confirm variant, then PasswordChanged",
      },
      { label: "Forgot it?", target: "ResetPassword" },
    ],
  },
  {
    name: "PasswordChanged",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 54,
        title: "Password updated",
        designFile: "PasswordChanged.dc.html",
      },
    ],
    exits: [{ label: "Back to security", target: "Security" }],
  },
  {
    name: "ChangePhone",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 55,
        title: "Change phone number",
        designFile: "ChangePhone.dc.html",
      },
    ],
    parameters: "steps number, code",
    exits: [
      { label: "Send code", target: null, note: "in place: step 2 (code)" },
      { label: "Verify new number", target: "PhoneChanged" },
    ],
  },
  {
    name: "PhoneChanged",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "profile",
    designScreens: [
      {
        screenNumber: 56,
        title: "Phone number changed",
        designFile: "PhoneChanged.dc.html",
      },
    ],
    exits: [{ label: "Back to settings", target: "Settings" }],
  },
  {
    name: "NotificationSettings",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "notifications",
    designScreens: [
      {
        screenNumber: 57,
        title: "Notifications",
        designFile: "NotificationSettings.dc.html",
      },
    ],
    exits: [{ label: "Switches", target: null, note: "in place" }],
  },
  {
    name: "Household",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "household",
    designScreens: [
      {
        screenNumber: 58,
        title: "Household members",
        designFile: "Household.dc.html",
      },
    ],
    exits: [
      { label: "+ Add a member", target: null, note: "form in place" },
      { label: "Send invite", target: "MemberInvited" },
      { label: "Member card", target: "MemberSheet" },
    ],
  },
  {
    name: "MemberInvited",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "household",
    designScreens: [
      {
        screenNumber: 59,
        title: "Member invited",
        designFile: "MemberInvited.dc.html",
      },
    ],
    exits: [{ label: "Back to household", target: "Household" }],
  },
  {
    name: "Privacy",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [
      {
        screenNumber: 60,
        title: "Privacy & data",
        designFile: "Privacy.dc.html",
      },
    ],
    exits: [
      {
        label: "Download my data",
        target: "DataExportRequested",
        note: "after confirm",
      },
      { label: "Correct my data", target: "SupportChat" },
      { label: "Privacy notice", target: "LegalDocument" },
      { label: "Delete my account", target: "DeleteAccount" },
    ],
  },
  {
    name: "DataExportRequested",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [
      {
        screenNumber: 61,
        title: "Data export requested",
        designFile: "DataExport.dc.html",
      },
    ],
    exits: [{ label: "Back to privacy", target: "Privacy" }],
  },
  {
    name: "DeleteAccount",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [
      {
        screenNumber: 62,
        title: "Delete account",
        designFile: "DeleteAccount.dc.html",
      },
    ],
    exits: [
      { label: "Wallet balance", target: "RefundAccount", note: "row" },
      {
        label: "Delete my account",
        target: "AccountDeleted",
        note: "after PIN entry",
      },
    ],
  },
  {
    name: "AccountDeleted",
    navigator: "Root",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [
      {
        screenNumber: 63,
        title: "Account deleted",
        designFile: "AccountDeleted.dc.html",
      },
    ],
    exits: [{ label: "Back to start", target: "Boot", note: "01" }],
  },
  {
    name: "Help",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "support",
    designScreens: [
      { screenNumber: 64, title: "Help & support", designFile: "Help.dc.html" },
    ],
    exits: [
      { label: "Chat with us", target: "SupportChat" },
      { label: "Question", target: "SupportChat", note: "every question row" },
      { label: "Call support", target: null, note: "opens the system dialler" },
      { label: "Footer", target: "LegalDocument" },
    ],
  },
  {
    name: "SupportChat",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "support",
    designScreens: [
      {
        screenNumber: 65,
        title: "Support chat",
        designFile: "SupportChat.dc.html",
      },
    ],
    parameters: "param draft?",
    exits: [
      { label: "Send", target: null, note: "in place" },
      { label: "Attach", target: null, note: "in place" },
    ],
  },
  {
    name: "SignOutSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "support",
    designScreens: [
      { screenNumber: 66, title: "Sign out", designFile: "SignOut.dc.html" },
    ],
    exits: [
      { label: "Stay signed in", target: null, note: "dismisses the sheet" },
      { label: "Sign out", target: "SignIn" },
    ],
  },
  {
    name: "CreatePin",
    navigator: "OnboardingStack",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "No artboard: PIN creation after CreatePassword, assembled from section 9 components.",
    exits: [
      {
        label: "Continue",
        target: "NotifPermission",
        note: "control label not designed",
      },
    ],
  },
  {
    name: "ChangePin",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "No artboard: opened by Change app PIN on Security, assembled from section 9 components.",
    exits: [],
  },
  {
    name: "WhenSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "passes",
    designScreens: [],
    notDesignedNote:
      "No artboard: pass time picker opened by Change on NewPass and Edit time on PassShare.",
    exits: [],
  },
  {
    name: "EventGuestList",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "passes",
    designScreens: [],
    notDesignedNote: "No artboard: opened by the Guest list row on EventPass.",
    exits: [],
  },
  {
    name: "HostRequestSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "gate",
    designScreens: [],
    notDesignedNote:
      "No artboard: host request sheet in the gate feature, assembled from section 9 components.",
    exits: [],
  },
  {
    name: "UnitSwitcherSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "home",
    designScreens: [],
    notDesignedNote: "No artboard: opened by the unit chip on Home.",
    exits: [],
  },
  {
    name: "AgreementViewer",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "tenancy",
    designScreens: [],
    notDesignedNote: "No artboard: opened by Agreement on Tenancy.",
    exits: [],
  },
  {
    name: "UssdPending",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "payments",
    designScreens: [],
    notDesignedNote:
      "No artboard: USSD payment waiting screen after PaymentAuth.",
    exits: [
      { label: "Auto", target: "PaymentSuccess", note: "payment settled" },
      { label: "Auto", target: "PaymentFailed", note: "payment failed" },
      {
        label: "Auto",
        target: "PowerPurchase",
        note: "power purchase paid by USSD",
      },
    ],
  },
  {
    name: "PaymentMethodSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "payments",
    designScreens: [],
    notDesignedNote:
      "No artboard: payment method picker opened by Pay on Power.",
    exits: [
      { label: "Method row", target: "PaymentAuth", note: "wallet, USSD" },
      { label: "Method row", target: "TransferPending", note: "bank transfer" },
      {
        label: "Method row",
        target: "UssdPending",
        note: "USSD, as listed in the Buy power row",
      },
    ],
  },
  {
    name: "MeterSwitcherSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "power",
    designScreens: [],
    notDesignedNote: "No artboard: opened by the meter card on Power.",
    exits: [],
  },
  {
    name: "MemberSheet",
    navigator: "AppStack",
    group: "Modals",
    kind: "sheet",
    featureFolder: "household",
    designScreens: [],
    notDesignedNote: "No artboard: opened by a member card on Household.",
    exits: [],
  },
  {
    name: "RefundAccount",
    navigator: "AppStack",
    group: "Pushed",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [],
    notDesignedNote:
      "No artboard: opened by the Wallet balance row on DeleteAccount.",
    exits: [],
  },
  {
    name: "LegalDocument",
    navigator: "AppStack",
    alsoRegisteredIn: ["AuthStack"],
    group: "Pushed",
    kind: "screen",
    featureFolder: "privacy",
    designScreens: [],
    notDesignedNote:
      "No artboard: Terms, Privacy notice and the legal list from CreatePassword, Settings, Privacy and Help.",
    exits: [],
  },
  {
    name: "NoHome",
    navigator: "Root",
    kind: "screen",
    featureFolder: "home",
    designScreens: [],
    notDesignedNote:
      "No artboard: Root screen for a signed-in user with no home.",
    exits: [],
  },
  {
    name: "ForceUpdate",
    navigator: "Root",
    kind: "screen",
    featureFolder: "auth",
    designScreens: [],
    notDesignedNote:
      "No artboard: Root screen that blocks the app until it is updated.",
    exits: [],
  },
] as const satisfies readonly DesignRouteDefinition[];

export type TenantRouteName = DesignRouteName<typeof tenantRoutes>;

export const tenantExitTargetsAreRegistered: UnregisteredExitTargets<
  typeof tenantRoutes
> = true;
