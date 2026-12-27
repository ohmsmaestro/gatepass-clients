/**
 * Every user-facing string, keyed by screen number (ARCHITECTURE ADR-08).
 * Screens never contain literals; design copy is entered verbatim (including
 * typographic apostrophes) from docs/design-notes/landlord-a.md. Strings for
 * states the design does not draw come from docs/03-landlord-app/TICKETS.md;
 * the ones no document gives are marked "proposed" for Design sign-off.
 *
 * Screens 111–125 keep their sections in the files beside this one
 * (`dashboard.ts`, `properties.ts`, `propertySetup.ts`, `unitDetail.ts`,
 * `tenantInvites.ts`, `tenancyChanges.ts`), and so do 126–149
 * (`reminders.ts`, `ledger.ts`, `disputes.ts`, `payoutAccount.ts`,
 * `notifications.ts`, `account.ts`, `settingsSupport.ts`, `team.ts`); they
 * are spread into `copy`, so every string is still read as
 * `copy.s118.footnote`.
 */

import { accountCopy } from "./account";
import { dashboardCopy } from "./dashboard";
import { disputesCopy } from "./disputes";
import { ledgerCopy } from "./ledger";
import { notificationsCopy } from "./notifications";
import { payoutAccountCopy } from "./payoutAccount";
import { propertiesCopy } from "./properties";
import { propertySetupCopy } from "./propertySetup";
import { remindersCopy } from "./reminders";
import { settingsSupportCopy } from "./settingsSupport";
import { teamCopy } from "./team";
import { tenancyChangesCopy } from "./tenancyChanges";
import { tenantInvitesCopy } from "./tenantInvites";
import { unitDetailCopy } from "./unitDetail";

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
  ...dashboardCopy,
  ...propertiesCopy,
  ...propertySetupCopy,
  ...unitDetailCopy,
  ...tenantInvitesCopy,
  ...tenancyChangesCopy,
  ...remindersCopy,
  ...ledgerCopy,
  ...disputesCopy,
  ...payoutAccountCopy,
  ...notificationsCopy,
  ...accountCopy,
  ...settingsSupportCopy,
  ...teamCopy,

  common: {
    wordmark: "Gatepass",
    back: "Back",
    showPassword: "Show password",
    hidePassword: "Hide password",
    phoneNumberLabel: "Phone number",
    phoneInvalid: "Enter a valid Nigerian mobile number",
    phonePrefix: "+234",
    tryAgain: "Try again",
    signIn: "Sign in",
    signOut: "Sign out",
    offline: "No internet. Check your connection and try again.",
    serviceTrouble: "Gatepass is having trouble. Try again.",
    rateLimited: "Too many tries. Wait a moment.",
    /** With the platform's `retryAfterSeconds` (SYSTEM_DESIGN section 14). */
    rateLimitedFor: (retryAfterSeconds: number) =>
      retryAfterSeconds < 60
        ? `Too many tries. Try again in ${retryAfterSeconds} ${retryAfterSeconds === 1 ? "second" : "seconds"}.`
        : `Too many tries. Try again in ${Math.ceil(retryAfterSeconds / 60)} ${Math.ceil(retryAfterSeconds / 60) === 1 ? "minute" : "minutes"}.`,
    somethingWentWrong: "Something went wrong. Try again.",
    ruleMet: "met",
    rulePending: "not yet checked",
    ruleFailed: "not met",
    lockedField: "Locked",
    cancel: "Cancel",
    done: "Done",
    notNow: "Not now",
    seeAll: "See all",
    none: "None",
  },

  /** Not designed: the state kit of TICKETS LND-115 and SYSTEM_DESIGN sections 12 and 14. */
  states: {
    loading: "Loading",
    errorTitle: "Something went wrong",
    // Proposed.
    errorBody: "We couldn’t load this. Try again.",
    notFound: "This item is no longer available.",
    offlineStale: (savedTime: string) =>
      `You’re offline. Showing what we saved ${savedTime}.`,
    // Proposed: offline with nothing saved to show.
    offlineNothingSavedTitle: "You’re offline",
    offlineNothingSavedBody: "Connect to the internet to see this.",
    offlineWrite: "Connect to the internet to do this.",
    /** Under a primary button while the phone is offline (SYSTEM_DESIGN section 12). */
    offlineWriteHelper: "You’re offline. Connect to continue.",
    writeTimedOut: "That took too long. Try again.",
    // Proposed: a refresh failed while saved data is on screen.
    refreshFailed: "We couldn’t refresh this.",
    changedWhileAway: "This changed while you were away.",
    staleVersion: "This was updated elsewhere. Check and save again.",
    // Proposed: the trace id under an error, for support.
    reference: (traceId: string) => `Reference ${traceId}`,
    discardTitle: "Discard changes?",
    keepEditing: "Keep editing",
    discard: "Discard",
    accessDenied:
      "You don’t have access to this. Ask the landlord to change your permissions.",
    landlordOnly: "Only the landlord can do this.",
  },

  /** Not designed: file rows and upload states (TICKETS LND-113). */
  uploads: {
    removeFile: "Remove file",
    // Proposed.
    removePhoto: (position: number) => `Remove photo ${position}`,
    retry: "Retry",
    // Proposed.
    uploading: "Uploading…",
    failed: "Upload failed",
    tooLarge: "This file is larger than 10 MB.",
    wrongType: "Use a PDF, JPG or PNG.",
    wrongTypePdfOnly: "Use a PDF.",
    photoLimit: "You can add up to 10 photos.",
    // Proposed: submit pressed while a file is still going up.
    stillUploading: "Wait for the upload to finish.",
    fileTypePdf: "PDF",
    fileTypeJpg: "JPG",
    fileTypePng: "PNG",
    // Proposed: a file kind the row cannot name.
    fileTypeOther: "File",
    acceptedTypesAndSize: "PDF, JPG or PNG · up to 10 MB",
    // Proposed copy: the upload in progress, with how much has been sent.
    uploadingPercent: (percent: number) => `Uploading… ${percent}%`,
    // Proposed copy: stops an upload that is still running.
    cancelUpload: "Cancel",
    // The sources of the upload zone. "Take photo" is the wording of the
    // profile photo sheet; the other two are proposed.
    takePhoto: "Take photo",
    // Proposed copy.
    photoLibrary: "Photo library",
    // Proposed copy.
    chooseFile: "Choose file",
    // Proposed copy (the wording of the profile photo sheet).
    cameraAccessNeeded: "Allow camera access in your phone’s settings.",
    // Proposed copy (the wording of the profile photo sheet).
    libraryAccessNeeded: "Allow photo access in your phone’s settings.",
  },

  /** Bottom tab bar (design notes, Shared patterns). */
  tabs: {
    accessibilityLabel: "Tabs",
  },

  /** Not designed: the date picker sheet. */
  datePicker: {
    previousMonth: "Previous month",
    nextMonth: "Next month",
  },

  /** Enum labels shared by several screens (SYSTEM_DESIGN section 5.1). */
  labels: {
    rentFrequency: {
      YEARLY: "Yearly",
      QUARTERLY: "Quarterly",
      MONTHLY: "Monthly",
    },
    paymentPlan: { FULL: "Pay in full", INSTALMENTS: "Instalments" },
    furnishing: {
      UNFURNISHED: "Unfurnished",
      SEMI_FURNISHED: "Semi",
      FURNISHED: "Furnished",
    },
    propertyType: {
      BLOCK_OF_FLATS: "Block of flats",
      DUPLEX: "Duplex",
      TERRACE: "Terrace",
      DETACHED: "Detached",
      SEMI_DETACHED: "Semi-detached",
      SELF_CONTAIN: "Self-contain",
    },
    inviteStatus: {
      WAITING: "Waiting",
      ACCEPTED: "Accepted",
      EXPIRED: "Expired",
      CANCELLED: "Cancelled",
    },
    /** "2-bed"; a unit without bedrooms reads "Studio" (proposed). */
    bedrooms: (bedroomCount: number) =>
      bedroomCount > 0 ? `${bedroomCount}-bed` : "Studio",
    caretakerPermission: {
      RECORD_CASH: "records cash",
      INVITE_TENANTS: "invites tenants",
      SEE_LEDGER: "sees the ledger",
    },
  },

  /** Rent status of a unit row on 111 and 115 (SYSTEM_DESIGN section 5.1). */
  rentStatus: {
    paid: "Paid",
    partPaid: "Part-paid",
    daysLate: (dayCount: number) =>
      dayCount === 1 ? "1 day late" : `${dayCount} days late`,
    // Proposed: overdue with no day count from the platform.
    late: "Late",
    dueInDays: (dayCount: number) =>
      dayCount === 1 ? "Due in 1 day" : `Due in ${dayCount} days`,
    // Proposed: due on the day itself.
    dueToday: "Due today",
    dueOn: (dayAndMonth: string) => `Due ${dayAndMonth}`,
    // Proposed: due with no date from the platform.
    due: "Due",
    paidOfAmount: (paidAmount: string, fullAmount: string) =>
      `${paidAmount} of ${fullAmount}`,
    amountDue: (amount: string) => `${amount} due`,
    paidUntil: (monthAndYear: string) => `Until ${monthAndYear}`,
    cashConfirmed: "Cash · confirmed",
    percentPaid: (percent: number) => `${percent}% paid`,
    vacant: "Vacant",
  },

  otp: {
    resendCode: "Resend code",
    sendNewCode: "Send a new code",
    resendIn: (countdown: string) => `Resend in ${countdown}`,
    invalid: (triesLeft: number | undefined) =>
      withTriesLeft("That code isn’t right.", triesLeft),
    expired: "That code has expired.",
  },

  /** Not designed: brand mark on the Paper background (SYSTEM_DESIGN 3.1, `Resolving`). */
  splash: {
    continueLabel: "Continue",
  },

  /** 100 · Landlord sign in (LandlordSignIn.dc.html) */
  s100: {
    accountTypeLabel: "Account type",
    resident: "Resident",
    landlord: "Landlord",
    heading: "Welcome back",
    subHeading: "Rent, tenants and payouts for your units.",
    passwordLabel: "Password",
    forgotPassword: "Forgot password?",
    submit: "Sign in",
    invitedByEstate: "Invited by your estate?",
    acceptInvite: "Accept invite",
    wrongPassword: (triesLeft: number | undefined) =>
      withTriesLeft("That password doesn’t match.", triesLeft),
    accountLocked: (time: string) => `Too many tries. Try again at ${time}.`,
    // Proposed: the platform gave no unlock time.
    accountLockedNoTime: "Too many tries. Try again later.",
    resetPassword: "Reset password",
    sessionExpired: "You’ve been signed out. Sign in again.",
    // Proposed.
    offline: "No internet. Connect to sign in.",
    // Proposed: back from the new-device code step after too many wrong codes.
    tooManyCodes: "Too many wrong codes. Sign in again.",
    // Proposed: two binaries, and the tenant app is not on this phone.
    residentAppMissing:
      "Residents sign in with the Gatepass app. It isn’t on this phone yet.",
    // Proposed copy: "Resident" was the role chosen on this phone last time.
    lastUsedAsResident: "You last used Gatepass as a resident on this phone.",
    // Proposed copy.
    openResidentApp: "Open the Gatepass app",
    // Proposed: a sign-in started from an invite.
    signInToAcceptInvite: "Sign in to accept your invite.",
    /** Unlock mode: the password prompt opened from the lock screen (proposed). */
    unlockHeading: "Use your password",
    unlockSubHeading: (maskedPhone: string) =>
      `Enter the password for ${maskedPhone}.`,
    unlockSubmit: "Unlock",
    unlockBack: "Back to PIN",
    unlockOffline: "No internet. Connect to use your password.",
    unlockNeedsFullSignIn:
      "We need to confirm this phone. Sign out, then sign in again.",
  },

  /** Not designed: new-device code step, layout of 105 (TICKETS LND-122). */
  newDevice: {
    title: "Confirm it’s you",
    bodyBeforePhone: "Enter the 6-digit code we sent by SMS to ",
    bodyAfterPhone: ".",
    verify: "Verify",
  },

  /** Not designed: sheet over 100 (TICKETS LND-131). */
  inviteCode: {
    title: "Enter your invite code",
    label: "Invite code",
    hint: "It’s in the message your estate sent you.",
    continueLabel: "Continue",
    // Proposed.
    placeholder: "PLM-4K7Q",
    invalid: "Enter the invite code, like PLM-4K7Q",
  },

  /** Not designed: an account with no landlord or caretaker membership (TICKETS LND-121). */
  noAccess: {
    heading: "This number has no landlord account",
    // Proposed.
    body: "Landlord accounts start with an invite from your estate. Enter the code from your invite, or switch to the resident app.",
    acceptInvite: "Accept invite",
    resident: "Resident",
    // Proposed.
    residentAppMissing: "The Gatepass app isn’t on this phone yet.",
  },

  /** 101 · Reset password (LandlordForgot.dc.html) */
  s101: {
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
    passwordReused: "Choose a password you haven’t used before.",
    // Proposed: the notices after the wizard restarts at step 1.
    startAgain: "That code is no longer valid. Start again to get a new one.",
    tooManyCodes: "Too many wrong codes. Start again to get a new one.",
  },

  /** 102 · Landlord password reset (LandlordResetDone.dc.html) */
  s102: {
    heading: "Password reset",
    body: "You’ve been signed out of other phones. Payouts resume in 24 hours, rent still comes in as normal.",
    changed: "Changed",
    payoutsResume: "Payouts resume",
    signIn: "Sign in",
  },

  /** 103 · Landlord invite (LandlordInviteLink.dc.html) */
  s103: {
    eyebrow: (estateName: string) => `Landlord invite · ${estateName}`,
    heading: (estateName: string) => `${estateName} added you as a landlord`,
    body: "Invite your tenants, collect rent straight to your bank and let Gatepass send rent reminders for you.",
    invitedBy: "Invited by",
    yourUnits: "Your units",
    inviteCode: "Invite code",
    expires: "Expires",
    accept: "Accept invite",
    alreadyRegistered: "Already registered?",
    signIn: "Sign in",
    /** Caretaker variant (TICKETS LND-138; proposed copy). */
    caretakerEyebrow: (propertyName: string) =>
      `Caretaker invite · ${propertyName}`,
    caretakerHeading: (landlordName: string) =>
      `${landlordName} added you as a caretaker`,
    caretakerBody:
      "Help run the property: record payments and invite tenants as the landlord allows.",
    caretakerProperties: "Properties",
    /** States the design does not draw (TICKETS LND-131, LND-137). */
    loading: "Loading your invite",
    expired: (inviterName: string) =>
      `This invite has expired. Ask ${inviterName} to send a new one.`,
    // Proposed: the platform did not name the inviter.
    expiredNoName:
      "This invite has expired. Ask your estate to send a new one.",
    notFound: "We can’t find that invite. Check the code.",
    used: "This invite has been used.",
    cancelled: "This invite was cancelled.",
    phoneMismatch: "This invite was sent to a different number.",
    // Proposed.
    noCode: "Open the link in your invite, or enter the code from it.",
    enterCode: "Enter invite code",
    loadFailed: "We couldn’t load your invite.",
    residentInvite:
      "This invite is for a resident. Open it in the Gatepass app.",
    openResidentApp: "Open Gatepass",
    residentAppMissing: "The Gatepass app isn’t on this phone yet.",
    noticeHeading: "Landlord invite",
  },

  /** 104 · Your details (LandlordSignup.dc.html) */
  s104: {
    title: "Your details",
    intro: "Confirm who you are. It takes about two minutes.",
    stepLabel: "Step 1 of 4 · Details",
    invitedBy: (inviterName: string) => `Invited by ${inviterName}`,
    roleAndUnits: (units: string) => `Landlord · ${units}`,
    firstNameLabel: "First name",
    lastNameLabel: "Last name",
    middleNameLabel: "Middle name (optional)",
    middleNameHint: "Use your name exactly as it is on your BVN.",
    phoneHint: "From your invite. We’ll text a code to confirm it.",
    emailLabel: "Email (optional)",
    emailHint: "For monthly statements and receipts.",
    ownershipLabel: "How you own these units",
    ownershipDetail: "Owner, family property or managing agent",
    ownershipOwner: "I own them",
    // Proposed labels for the two options the design names but does not draw.
    ownershipFamilyProperty: "It’s family property",
    ownershipManagingAgent: "I manage them for the owner",
    ownershipPlaceholder: "Choose one",
    banner:
      "Only your estate can add landlords, so tenants know every landlord here is real.",
    continueLabel: "Continue",
    phoneInUse:
      "You already have a Gatepass account. Sign in to accept this invite.",
    phoneInUseTitle: "You already have an account",
    phoneMismatch: (inviterName: string) =>
      `This invite was sent to a different number. Ask ${inviterName} to update your invite.`,
    // Proposed.
    firstNameRequired: "Enter your first name",
    lastNameRequired: "Enter your last name",
    emailInvalid: "Enter a valid email address",
    ownershipRequired: "Choose how you own these units",
    inviteGone: "This invite can no longer be used. Open your invite again.",
    /** Caretaker variant (TICKETS LND-138; proposed copy). */
    caretakerStepLabel: "Step 1 of 3 · Details",
    caretakerRole: (place: string) => `Caretaker · ${place}`,
    caretakerMiddleNameHint: "Use your name as it is on your ID.",
  },

  /** 105 · Confirm your number (LandlordVerifyPhone.dc.html) */
  s105: {
    title: "Confirm your number",
    stepLabel: "Step 2 of 4 · Phone",
    caretakerStepLabel: "Step 2 of 3 · Phone",
    bodyBeforePhone: "Enter the 6-digit code we sent by SMS to ",
    bodyAfterPhone: ".",
    sendByWhatsApp: "Send by WhatsApp",
    sentOnWhatsApp: "Sent on WhatsApp",
    wrongNumber: (inviterName: string) =>
      `Wrong number? Ask ${inviterName} to update your invite.`,
    verify: "Verify",
    // Proposed.
    tooManyCodes: "Too many wrong codes. Go back and ask for a new code.",
  },

  /** 106 · Create a password (LandlordPassword.dc.html) */
  s106: {
    title: "Create a password",
    stepLabel: "Step 3 of 4 · Password",
    caretakerStepLabel: "Step 3 of 3 · Password",
    passwordLabel: "Password",
    confirmPasswordLabel: "Confirm password",
    strengthLabel: "Password strength",
    // Only "Strong" is drawn; the other level names are from TICKETS LND-134.
    strengthWeak: "Weak",
    strengthFair: "Fair",
    strengthStrong: "Strong",
    strengthVeryStrong: "Very strong",
    ruleMinimumLength: "At least 8 characters",
    ruleNumberOrSymbol: "A number or symbol",
    ruleMatch: "Passwords match",
    ruleNotPhoneNumber: "Doesn’t use your phone number",
    consentStart: "I agree to the ",
    consentTerms: "Landlord Terms",
    consentAnd: " and ",
    consentPrivacy: "Privacy notice",
    consentEnd: ". Tenant data stays in Nigeria under the NDPA 2023.",
    consentAccessibilityLabel:
      "I agree to the Landlord Terms and Privacy notice. Tenant data stays in Nigeria under the NDPA 2023.",
    caretakerConsentTerms: "Terms",
    caretakerConsentEnd: ".",
    caretakerConsentAccessibilityLabel:
      "I agree to the Terms and Privacy notice.",
    continueLabel: "Continue",
    // Proposed.
    consentRequired: "Tick the box to agree before you continue.",
    // Proposed: the Terms or the Privacy notice changed while the person was signing up.
    consentOutdated:
      "Our Terms or Privacy notice have just been updated. Read them, then tap Continue again.",
    signupExpired: "Your sign-up took too long. Open your invite again.",
    openInvite: "Open invite",
    nameRequired: "Go back and enter your first and last name.",
  },

  /** Not designed: PIN creation between 106 and 107 (TICKETS LND-118). */
  createPin: {
    title: "Create your app PIN",
    subHeading: "You’ll use it to confirm payout and password changes.",
    confirmSubHeading: "Enter it again",
    weak: "Choose a PIN that’s harder to guess.",
    // Proposed.
    mismatch: "Those PINs don’t match. Try again.",
    saving: "Saving your PIN",
    pinEntered: "PIN entered",
    deleteKey: "Delete",
  },

  /** Not designed: step-up sheet (TICKETS LND-118, ADR-09). */
  pinSheet: {
    title: "Confirm with app PIN",
    wrongPin: (triesLeft: number | undefined) =>
      withTriesLeft("Wrong PIN.", triesLeft),
    locked: "PIN locked for 15 minutes. Use your password.",
    // Proposed: one line per purpose.
    body: "Enter your 4-digit app PIN to change the payout account.",
    bodyByPurpose: {
      PAYOUT_ACCOUNT:
        "Enter your 4-digit app PIN to change the payout account.",
      PASSWORD_CHANGE: "Enter your 4-digit app PIN to change your password.",
      ACCOUNT_DELETION: "Enter your 4-digit app PIN to close your account.",
    },
    checking: "Checking your PIN",
    // Proposed: the password way in when the PIN is locked (TICKETS LND-118).
    usePassword: "Use your password",
    passwordTitle: "Confirm with your password",
    passwordBody:
      "Your PIN is locked. Enter your password and choose a new app PIN to continue.",
    passwordLabel: "Password",
    passwordWrong: "That password doesn’t match.",
    passwordContinue: "Continue",
    newPinTitle: "Choose a new app PIN",
    newPinBody: "You’ll use it from now on to unlock and confirm changes.",
    stillLocked: "Your PIN is still locked. Try again in 15 minutes.",
  },

  /** Not designed: statement downloads (TICKETS LND-184). */
  exports: {
    sheetTitle: "Export",
    statementPdf: "Statement (PDF)",
    statementCsv: "Statement (CSV)",
    viewSettlements: "View settlements",
    pdf: "PDF",
    csv: "CSV",
    preparing: "Preparing your statement…",
    ready: "Statement ready",
    notifyWhenReady: "We’ll notify you when your statement is ready.",
    failed: "Couldn’t prepare the statement. Try again.",
    // Proposed: the platform has no statements yet (endpoint answers 404).
    unavailable: "Statements aren’t available yet.",
    // Proposed: the title of the share sheet.
    shareTitle: "Gatepass statement",
    // Proposed: the emailed copy of a statement (PLT-244).
    emailCopy: "Also email me a copy",
    readyAndEmailed: "Statement ready. We’ve emailed you a copy.",
    noEmailAddress: "Add an email address in your profile to get a copy by email.",
    emailUndeliverable:
      "Emails to your address aren’t getting through. Check it in your profile.",
  },

  /** Not designed: "Which landlord?" for a caretaker of several landlords (TICKETS LND-206). */
  landlordChooser: {
    title: "Which landlord?",
    // Proposed.
    body: "You help run properties for more than one landlord. Choose who you’re working for now.",
    switchTitle: "Switch account",
    ownProfile: (estateName: string) => `Your properties · ${estateName}`,
    caretakerFor: (landlordName: string, estateName: string) =>
      `${landlordName} · ${estateName}`,
    caretakerRole: "Caretaker",
    landlordRole: "Landlord",
    current: "Current",
  },

  /** Not designed: notification permission and foreground pushes (TICKETS LND-112). */
  /**
   * Not designed: the build is below the minimum supported version
   * (platform SYSTEM_DESIGN section 3). The words are the tenant app's.
   */
  forceUpdate: {
    title: "Update Gatepass",
    body: "This version is no longer supported.",
    update: "Update",
    openFailed:
      "We couldn’t open the store. Update Gatepass from your app store.",
  },

  push: {
    // Proposed.
    prePromptTitle: "Know the moment rent lands",
    prePromptBody:
      "Turn on notifications to hear about payments, disputes and tenants as they happen.",
    prePromptAllow: "Turn on notifications",
    // Proposed: the security banner of `NEW_DEVICE_SIGNIN`.
    newDeviceSignIn: (deviceLabel: string) =>
      `New sign-in on ${deviceLabel}. If this wasn’t you, change your password.`,
    newDeviceSignInNoLabel:
      "New sign-in on another phone. If this wasn’t you, change your password.",
    itemUnavailable: "This item is no longer available.",
  },

  /** Not designed: an invite link opened while signed in (TICKETS LND-137). */
  signedInInvite: {
    accepted: "Invite accepted",
    // Proposed.
    accountNotice: (maskedPhone: string) =>
      `You’re signed in as ${maskedPhone}. Accepting adds this invite to your account.`,
  },

  /** Not designed: the lock overlay, pattern of the tenant app's 04 · Unlock (proposed copy). */
  appLock: {
    welcomeBack: (firstName: string) => `Welcome back, ${firstName}`,
    welcomeBackNoName: "Welcome back",
    prompt: "Enter your 4-digit app PIN",
    unlock: "Unlock",
    usePassword: "Use password",
    notYouSignOut: "Not you? Sign out",
    wrongPin: (triesLeft: number | undefined) =>
      withTriesLeft("Wrong PIN.", triesLeft),
    lockedUntil: (time: string) =>
      `PIN locked until ${time}. Use your password.`,
    lockedNoTime: "PIN locked. Use your password.",
    needsInternet: "No internet. Connect to unlock, or try again in a moment.",
  },

  /** 107 · Verify your identity (LandlordKyc.dc.html) */
  s107: {
    title: "Verify your identity",
    intro: "Needed before you can receive rent. It takes about a minute.",
    stepLabel: "Step 4 of 4 · Identity",
    verifyWith: "Verify with",
    bvn: "BVN",
    nin: "NIN",
    bvnLabel: "Bank Verification Number",
    bvnHint: "Dial *565*0# on your bank line if you forgot it.",
    ninLabel: "National Identification Number",
    ninHint: "It’s on your NIN slip or the NIMC app.",
    dateOfBirthLabel: "Date of birth",
    dateOfBirthPlaceholder: "DD / MM / YYYY",
    reassurance:
      "We only check that your name matches your bank account so tenants pay the right person. We never see your bank balance.",
    verify: "Verify",
    verifying: "Verifying…",
    mismatch:
      "We couldn’t match that to your name. Check the number and date of birth.",
    attemptsExceeded: "Try again tomorrow or contact support.",
    // Proposed wording for the attempts left after a mismatch.
    attemptsLeft: (attemptsLeft: number) =>
      attemptsLeft === 1
        ? "1 try left today."
        : `${attemptsLeft} tries left today.`,
    // Proposed.
    providerUnavailable: "We can’t check identities right now.",
    identityNumberIncomplete: "Enter all 11 digits",
    dateOfBirthInvalid: "Enter a real date, like 14 / 03 / 1968",
    dateOfBirthUnderAge: "You must be at least 18",
    stillVerifying:
      "This is taking longer than usual. Your details are safe; check again in a moment.",
    checkAgain: "Check again",
  },

  /** 108 · Identity verified (KycSuccess.dc.html) */
  s108: {
    heading: "You’re verified",
    bodyBvn:
      "Name matches your BVN. Add your payout account next, then your first property.",
    bodyNin:
      "Name matches your NIN. Add your payout account next, then your first property.",
    name: "Name",
    verifiedWith: "Verified with",
    status: "Status",
    readyToReceiveRent: "Ready to receive rent",
    addPayoutAccount: "Add payout account",
    goToDashboard: "Go to dashboard",
  },

  /** 109 · Payout account (PayoutSetup.dc.html) */
  s109: {
    title: "Payout account",
    intro: "Last step before you can collect rent.",
    progressLabel: "Step 3 of 3",
    bannerBvn:
      "Rent from your tenants settles here. The account name must match your BVN",
    // Proposed: the identity was checked with NIN (D-25).
    bannerVerifiedName:
      "Rent from your tenants settles here. The account name must match your verified name",
    bankLabel: "Bank",
    bankDetail: (bankCount: number) =>
      `Search ${bankCount} banks and microfinance banks`,
    // Proposed.
    bankPlaceholder: "Choose your bank",
    accountNumberLabel: "Account number",
    accountNumberHint: "10-digit NUBAN",
    checking: "Checking account…",
    matchesBvn: "Matches BVN",
    matchesVerifiedName: "Matches your verified name",
    mismatch: (accountName: string, legalName: string) =>
      `This account is in another name: ${accountName}. It must match ${legalName}.`,
    // Proposed: the legal name could not be loaded.
    mismatchNoLegalName: (accountName: string) =>
      `This account is in another name: ${accountName}. It must match your verified name.`,
    notFound: "We couldn’t find that account.",
    unavailable: "We can’t check accounts right now.",
    scheduleLabel: "When should we pay you?",
    scheduleNextDay: "Next day",
    scheduleWeekly: "Weekly",
    scheduleMonthly: "Monthly",
    noteNextDay: "Each payment settles the next business day. Free.",
    noteWeekly: "Paid every Monday for the week before. Free.",
    noteMonthly: "Paid on the 1st for the month before. Free.",
    useForAllTitle: "Use for all my properties",
    useForAllDetail: "You can set a different account per property later",
    save: "Save payout account",
    /** Bank picker sheet (TICKETS LND-141). */
    bankSheetTitle: "Choose your bank",
    bankSearchLabel: "Search banks",
    bankNoMatch: (searchText: string) => `No bank matches “${searchText}”.`,
    // Proposed.
    banksLoading: "Loading banks",
    banksLoadFailed: "We couldn’t load the bank list.",
    bankMicrofinance: "Microfinance bank",
  },

  /** 110 · Payout account saved (PayoutAdded.dc.html) */
  s110: {
    heading: "You can collect rent now",
    bodyNextDay: (account: string) =>
      `Payments from your tenants will settle to ${account} the next business day.`,
    // Weekly and monthly are not drawn; copy from TICKETS LND-143.
    bodyWeekly: (account: string) =>
      `Payments from your tenants will settle to ${account} every Monday.`,
    bodyMonthly: (account: string) =>
      `Payments from your tenants will settle to ${account} on the 1st of each month.`,
    account: "Account",
    name: "Name",
    schedule: "Schedule",
    scheduleNextDay: "Next business day",
    scheduleWeekly: "Every Monday",
    scheduleMonthly: "1st of the month",
    addFirstProperty: "Add your first property",
    goToDashboard: "Go to dashboard",
  },

  /** Development only; never shown in preview or production builds. */
  developer: {
    routesButton: "Routes",
    statesButton: "States",
    /** The state-kit gallery (LND-115): development builds only. */
    stateKit: {
      title: "State kit",
      introduction:
        "Every loading, empty, error, offline and confirm state the screens use. Nothing here talks to the platform.",
      loading: "Loading",
      empty: "Empty",
      error: "Error",
      offline: "Offline",
      confirm: "Confirm",
      exampleMonth: "November 2026",
      exampleSave: "Save changes",
      openDiscard: "Show “Discard changes?”",
    },
  },
} as const;
