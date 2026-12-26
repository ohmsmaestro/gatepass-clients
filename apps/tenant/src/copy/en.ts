import { foundationCopy } from "./foundation";
import { staffAndEventPassesCopy } from "./staffAndEventPasses";
import { gateCopy } from "./gate";
import { notificationsCopy } from "./notifications";
import { tenancyCopy } from "./tenancy";
import { profileCopy } from "./profile";
import { securityCopy } from "./security";
import { householdCopy } from "./household";
import { privacyCopy } from "./privacy";
import { supportCopy } from "./support";
import { homeCopy } from "./home";
import { paymentsCopy } from "./payments";
import { disputesCopy } from "./disputes";
import { powerCopy } from "./power";
import { passesCopy } from "./passes";

/**
 * Every user-facing string, keyed `screen.element`. Screens never contain
 * literals; design copy is entered verbatim (including typographic
 * apostrophes) as each screen is built. Strings for states the design does
 * not draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */

function triesLeftText(triesLeft: number): string {
  return triesLeft === 1 ? "1 try left." : `${triesLeft} tries left.`;
}

function withTriesLeft(
  sentence: string,
  triesLeft: number | undefined,
): string {
  return triesLeft === undefined
    ? sentence
    : `${sentence} ${triesLeftText(triesLeft)}`;
}

export const copy = {
  common: {
    wordmark: "Gatepass",
    back: "Back",
    showPassword: "Show password",
    hidePassword: "Hide password",
    phoneNumberLabel: "Phone number",
    phoneInvalid: "Enter a valid Nigerian mobile number",
    tryAgain: "Try again",
    offline: "No internet. Check your connection and try again.",
    serviceTrouble: "Gatepass is having trouble right now. Try again.",
    rateLimited: "Too many tries. Wait a moment.",
    somethingWentWrong: "Something went wrong. Try again.",
    ruleMet: "met",
    rulePending: "not yet checked",
    ruleFailed: "not met",
    close: "Close",
    needsInternet: "Needs internet",
  },

  /** Not designed · rooted or jailbroken phone (SYSTEM_DESIGN section 12, TEN-217). */
  deviceIntegrity: {
    // Proposed copy: the design has no warning for a rooted or jailbroken phone.
    title: "This phone may not be secure",
    // Proposed copy
    body: "This phone looks rooted or jailbroken. Other apps on it may be able to read what Gatepass keeps here.",
    // Proposed copy
    switchedOff:
      "To protect your home, you’ll need internet to unlock the app with your PIN and to make passes on this phone.",
    // Proposed copy
    acknowledge: "OK",
    // Proposed copy: the line under New pass when signing offline is off.
    offlinePassesOff:
      "Passes can’t be made offline on this phone. Connect to make a pass.",
  },

  /** Shared loading, error and offline words (SYSTEM_DESIGN section 14). Not designed. */
  states: {
    errorTitle: "Something went wrong",
    errorBody: "We couldn’t load this. Try again.",
    notFound: "This is no longer available.",
    accessDenied: "You don’t have access to this.",
    offlineStale: (savedTime: string) =>
      `You’re offline. Showing what we saved ${savedTime}.`,
    offlineNothingSavedTitle: "You’re offline",
    offlineNothingSavedBody: "Connect to the internet to see this.",
    refreshFailed: "We couldn’t refresh this.",
    reference: (traceId: string) => `Reference ${traceId}`,
  },

  otp: {
    groupLabel: "6-digit code",
    resendCode: "Resend code",
    resendIn: (countdown: string) => `Resend in ${countdown}`,
    invalid: (triesLeft: number | undefined) =>
      withTriesLeft("That code isn't right.", triesLeft),
    expired: "That code has expired.",
  },

  /** 01 · Splash (Splash.dc.html) */
  splash: {
    tagline: "Your gate, your rent, one home.",
    footer: "Made for Lagos homes",
    continueLabel: "Continue",
  },

  /** 02 · Sign in (SignIn.dc.html) */
  signIn: {
    accountTypeLabel: "Account type",
    resident: "Resident",
    landlord: "Landlord",
    heading: "Welcome back",
    subHeadingForHome: (homeLabel: string) => `Sign in to ${homeLabel}.`,
    subHeadingGeneric: "Sign in to your home.",
    passwordLabel: "Password",
    forgotPassword: "Forgot password?",
    submit: "Sign in",
    newHere: "New here?",
    joinWithInvite: "Join with your invite",
    wrongPassword: (triesLeft: number | undefined) =>
      withTriesLeft("That password doesn’t match.", triesLeft),
    accountLocked: (time: string) =>
      `Too many tries. Try again at ${time} or reset your password.`,
    accountLockedNoTime:
      "Too many tries. Try again later or reset your password.",
    offline: "No internet. Connect to sign in.",
    sessionExpired: "You've been signed out. Sign in again.",
    tooManyCodes: "Too many wrong codes. Sign in again.",
    landlordAppMissing:
      "Landlords sign in with the Gatepass Landlord app. It isn't on this phone yet.",
    /** Unlock mode: the password prompt opened from the lock screen. */
    unlockHeading: "Use your password",
    unlockSubHeading: (maskedPhone: string) =>
      `Enter the password for ${maskedPhone}.`,
    unlockSubmit: "Unlock",
    unlockBack: "Back to PIN",
    unlockOffline: "No internet. Connect to use your password.",
    unlockNeedsFullSignIn:
      "We need to confirm this phone. Sign out, then sign in again.",
  },

  /** 03 · Confirm it's you (NewDevice.dc.html) */
  newDevice: {
    title: "Confirm it’s you",
    noticeBeforePhone:
      "This is a new phone for your account. For your safety we sent a code to ",
    noticeAfterPhone: ".",
    sendByWhatsApp: "Send by WhatsApp",
    helper:
      "Your other phone will be told about this sign-in. Not you? Change your password straight away.",
    submit: "Verify and continue",
  },

  /** 04 · Unlock (AppLock.dc.html) */
  appLock: {
    welcomeBack: (firstName: string) => `Welcome back, ${firstName}`,
    welcomeBackNoName: "Welcome back",
    prompt: "Enter your 4-digit app PIN",
    pinEntered: "PIN entered",
    deleteKey: "Delete",
    unlock: "Unlock",
    usePassword: "Use password",
    notYouSignOut: "Not you? Sign out",
    wrongPin: (triesLeft: number | undefined) =>
      withTriesLeft("That PIN doesn't match.", triesLeft),
    lockedUntil: (time: string) =>
      `PIN locked until ${time}. Use your password.`,
    lockedNoTime: "PIN locked. Use your password.",
    needsInternet: "No internet. Connect to unlock, or try again in a moment.",
  },

  /** 05 · Reset password (ForgotPassword.dc.html) */
  resetPassword: {
    backToSignIn: "Back to sign in",
    stepLabel: (step: number) => `Step ${step} of 3`,
    phoneHeading: "Reset your password",
    phoneSubHeading: "We’ll text a 6-digit code to your phone.",
    sendCode: "Send code",
    codeHeading: "Enter the code",
    codeSubHeading: (maskedPhone: string) => `Sent to ${maskedPhone}.`,
    didNotGetIt: "Didn’t get it?",
    continueLabel: "Continue",
    passwordHeading: "Choose a new password",
    passwordSubHeading: "You’ll use it the next time you sign in.",
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm new password",
    ruleMinimumLength: "At least 8 characters",
    ruleNumberOrSymbol: "Includes a number or symbol",
    ruleMatch: "Both passwords match",
    savePassword: "Save password",
    startAgain: "That code is no longer valid. Start again to get a new one.",
    tooManyCodes: "Too many wrong codes. Start again to get a new one.",
  },

  /** 06 · Password reset (ResetSuccess.dc.html) */
  resetSuccess: {
    heading: "Password changed",
    body: "Use your new password next time you sign in. We signed you out of other phones to keep your account safe.",
    signIn: "Sign in",
  },

  /** 07 · Join with an invite (SignUpRole.dc.html) */
  joinInvite: {
    heading: "Join with your invite",
    body: "Gatepass is invite-only. Open the link in your WhatsApp or SMS invite, or type the code from it.",
    codeLabel: "Invite code",
    lookingUp: "Looking up your invite",
    inviteFound: "Invite found",
    invitedYou: (inviterName: string) => `${inviterName} invited you`,
    roleTenant: "Tenant",
    roleLandlord: "Landlord",
    roleHousehold: "Household",
    roleCaretaker: "Caretaker",
    roleAndPlace: (role: string, place: string) => `${role} · ${place}`,
    howJoiningWorks: "How joining works",
    chainEstate: "Estate",
    chainEstateDetail: "Registers with Gatepass",
    chainLandlord: "Landlord",
    chainLandlordDetail: "Invited by the estate",
    chainTenant: "Tenant",
    chainTenantDetail: "Invited by the landlord",
    noInviteYet: "No invite yet?",
    noInviteYetDetail: "Ask your landlord or estate to send one",
    runAnEstate: "Run an estate?",
    registerYourEstate: "Register your estate",
    securityGuard: "Security guard? Your estate sets up the gate phone.",
    accept: "Accept invite",
    notFound: "We can't find that code. Check your invite message.",
    expired: (inviterName: string) =>
      `This invite has expired. Ask ${inviterName} to send a new one.`,
    expiredNoName: "This invite has expired. Ask for a new one.",
    alreadyUsed: "This invite was already used.",
    signIn: "Sign in",
    phoneMismatch:
      "This invite was sent to a different phone number. Sign in with that number to accept it.",
    landlordInvite:
      "This invite is for a landlord. Open it in the Gatepass Landlord app.",
  },

  /** 08 · No invite yet? (LinkLandlord.dc.html) */
  noInvite: {
    title: "No invite yet?",
    body: "Gatepass accounts start with an invite. We’ll write the message, you send it.",
    roleEyebrow: "I am a",
    roleTenant: "Tenant",
    roleLandlord: "Landlord",
    tenantCardTitle: "Ask your landlord",
    tenantCardBody:
      "Landlords invite their tenants so rent and receipts match on both sides.",
    tenantMessage:
      "Hi, please add me on Gatepass for my home so I can pay rent and let guests in. gatepass.ng/landlords",
    landlordCardTitle: "Ask your estate office",
    landlordCardBody: "Estates invite landlords so every unit is verified.",
    landlordMessage:
      "Hello, please invite me to Gatepass as landlord for my units. gatepass.ng/estates",
    messageLabel: "Message we wrote for you",
    theirPhoneLabel: "Their phone number (optional)",
    theirPhonePlaceholder: "+234 802 555 0147",
    helper:
      "We don’t create an account or contact anyone until they send you an invite.",
    send: "Send on WhatsApp",
  },

  /** 09 · Request sent (InviteRequested.dc.html) */
  inviteRequested: {
    heading: "Request sent",
    body: "Your invite will arrive by WhatsApp or SMS. It usually takes less than a day.",
    sentTo: "Sent to",
    via: "Via",
    viaWhatsApp: "WhatsApp",
    codeLooksLike: "Your code will look like",
    codeExample: "PLM-XXXX",
    enterCode: "Enter a code",
    backToStart: "Back to start",
  },

  /** 10 · Welcome and sign in (Onboarding.dc.html) */
  welcome: {
    heroChip: "CODE 482 913",
    headingStart: "Your gate, your rent, ",
    headingEmphasis: "one home.",
    body: "Let guests in with a code, pay rent and NEPA tokens, and keep every receipt in one place.",
    haveInvite: "I have an invite",
    haveAccount: "Have an account?",
    signIn: "Sign in",
    guard: "Guard?",
    gateMode: "Gate mode",
    guardAppMissing:
      "Gate mode is in the Gatepass Guard app. Your estate sets up the gate phone.",
  },
  signupPhone: {
    heading: "What's your phone number?",
    subHeading:
      "Use the number your landlord invited. We matched it to your invite.",
    subHeadingHousehold:
      "Use the number you were invited with. We matched it to your invite.",
    helper: "We'll text you a 6-digit code.",
    noInviteYet: "No invite yet?",
    askLandlord: "Ask your landlord",
    sendCode: "Send code",
    phoneMismatch:
      "This isn't the number your landlord invited. Check the number or ask them to resend the invite.",
    phoneInUse: "You already have a Gatepass account.",
    phoneInUseSignIn: "Sign in",
    phoneInUseAfter: " to add this home.",
    inviteGone: "This invite can no longer be used. Enter your code again.",
  },
  signupOtp: {
    heading: "Enter the code we sent",
    sentBySms: (phone: string) => `Sent by SMS to ${phone}.`,
    sentByWhatsApp: (phone: string) => `Sent by WhatsApp to ${phone}.`,
    useWhatsApp: "Use WhatsApp instead",
    verify: "Verify",
    tooManyCodes: "Too many wrong codes. Enter your phone number again.",
  },

  /** 11 · Create a password (CreatePassword.dc.html) */
  createPassword: {
    title: "Create a password",
    body: "You’ll use it to sign in on a new phone. Day to day, your 4-digit app PIN is enough.",
    progressLabel: "Step 2 of 3",
    passwordLabel: "Password",
    confirmPasswordLabel: "Confirm password",
    ruleMinimumLength: "At least 8 characters",
    ruleNumberOrSymbol: "A number or symbol",
    ruleNotPhoneNumber: "Doesn't use your phone number",
    mismatch: "Passwords don't match.",
    consentStart: "I agree to the ",
    consentTerms: "Terms",
    consentAnd: " and ",
    consentPrivacy: "Privacy notice",
    consentEnd: ". My data stays in Nigeria under the NDPA 2023.",
    consentAccessibilityLabel:
      "I agree to the Terms and Privacy notice. My data stays in Nigeria under the NDPA 2023.",
    consentRequired: "Tick the box to agree before you continue.",
    // Not designed: the Terms or the Privacy notice changed while signing up.
    consentOutdated:
      "Our Terms or Privacy notice changed. Read them again, then continue.",
    continueLabel: "Continue",
    signupExpired: "Your sign-up took too long. Enter your invite code again.",
  },

  /** Not designed (G-01): keypad of 04 · Unlock (AppLock.dc.html), light theme */
  createPin: {
    title: "Create your app PIN",
    subHeading: "4 digits · for unlocking and payments",
    confirmSubHeading: "Enter it again to confirm",
    mismatch: "Those PINs don't match. Try again.",
    weak: "Choose a PIN that's harder to guess.",
    saving: "Saving your PIN",
  },

  /** 12 · Allow notifications (NotifPermission.dc.html) */
  notifPermission: {
    progressLabel: "Step 3 of 3",
    sampleArrivalTitle: "Kemi has arrived",
    sampleArrivalBody: "Checked in at Gate 1 · 2:14 pm",
    sampleRequestTitle: "Someone is at the gate",
    sampleRequestBody: "Let in or decline in one tap",
    heading: "Know who's at the gate",
    body: "Without notifications, the guard has to call you. We never send adverts.",
    allow: "Allow notifications",
    later: "Maybe later",
  },

  /** 13 · Review your tenancy invite (InviteReview.dc.html) */
  inviteReview: {
    progressLabel: "Step 3 of 3",
    accountReady: "Account ready",
    heading: (landlordName: string, unitLabel: string) =>
      `${landlordName} invited you to ${unitLabel}`,
    body: "Check the terms. When you confirm, you'll both see the same record.",
    landlord: "Landlord",
    landlordVerified: "Landlord · verified",
    landlordVerifiedBy: {
      BVN: "Landlord · BVN verified",
      NIN: "Landlord · NIN verified",
    },
    rent: "Rent",
    perYear: (amount: string) => `${amount} / year`,
    perQuarter: (amount: string) => `${amount} / quarter`,
    perMonth: (amount: string) => `${amount} / month`,
    starts: "Starts",
    cautionDeposit: "Caution deposit",
    serviceCharge: "Service charge",
    paysTo: "Pays to",
    payeeNotSet: "Not set up yet",
    confirm: "Confirm tenancy",
    somethingWrong: "Something's wrong?",
    suggestChange: "Suggest a change",
    waitingForReply: (landlordName: string) =>
      `Waiting for ${landlordName} to reply to your suggestion`,
    loading: "Loading your tenancy invite",
    expired: (landlordName: string) =>
      `This invite has expired. Ask ${landlordName} to send it again.`,
    expiredNoName:
      "This invite has expired. Ask your landlord to send it again.",
    backToStart: "Back to start",
    loadFailed: "We couldn't load your invite.",
    noInvite: "There is no tenancy invite waiting for you.",
    goHome: "Go to home",
  },

  /** 14 · Tenancy linked (TenancyLinked.dc.html) */
  tenancyLinked: {
    heading: (unitLabel: string) => `You're linked to ${unitLabel}`,
    body: (landlordName: string) =>
      `${landlordName} has been told. You can now make gate passes and pay rent here.`,
    unit: "Unit",
    nextRentDue: "Next rent due",
    landlord: "Landlord",
    makeFirstPass: "Make my first pass",
    goHome: "Go to home",
  },

  /** 15 · Create your first pass (FirstRun.dc.html) */
  firstRun: {
    skip: "Skip",
    eyebrow: (unitLabel: string) => `You're linked to ${unitLabel}`,
    eyebrowNoUnit: "You're linked",
    heading: "Let's make your first pass",
    body: "Here's a sample pass to yourself. Guests get one like it on WhatsApp, with no app to install.",
    samplePassLabel: "Sample pass",
    sampleCardLabel: "SAMPLE · GUEST PASS",
    sampleName: (firstName: string) => `${firstName} (you)`,
    sampleNameNoName: "You",
    sampleHome: (unitLabel: string, estateName: string) =>
      `${unitLabel} · ${estateName}`,
    sampleChip: "Sample",
    gateCodeLabel: "Gate code",
    sampleGateCode: "100200",
    sampleValidity: "Today · 4 hours · 1 entry",
    bulletDefaults: "Today, 4 hours and 1 entry are set for you",
    bulletArrival: "We'll tell you the moment they arrive",
    makeRealPass: "Make a real pass",
  },

  home: homeCopy,
  passes: passesCopy,
  foundation: foundationCopy,
  staffAndEventPasses: staffAndEventPassesCopy,
  gate: gateCopy,
  notifications: notificationsCopy,
  tenancy: tenancyCopy,
  profile: profileCopy,
  security: securityCopy,
  household: householdCopy,
  privacy: privacyCopy,
  support: supportCopy,
  payments: paymentsCopy,
  disputes: disputesCopy,
  power: powerCopy,

  /** Development only; never shown in preview or production builds. */
  developer: {
    routesButton: "Routes",
  },
} as const;
