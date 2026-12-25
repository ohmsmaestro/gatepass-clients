/**
 * 52 · Password & security, 53 · Change password, 54 · Password updated, Change app PIN, 55 · Change phone number, 56 · Phone number changed. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */

function triesLeftText(triesLeft: number | undefined): string {
  if (triesLeft === undefined) {
    return "";
  }
  return triesLeft === 1 ? " 1 try left." : ` ${triesLeft} tries left.`;
}

export const securityCopy = {
  /** 52 · Password & security (Security.dc.html) */
  hub: {
    title: "Password & security",
    credentialsLabel: "Password and app PIN",
    changePassword: "Change password",
    lastChanged: (age: string) => `Last changed ${age}`,
    changedToday: "today",
    changedYesterday: "yesterday",
    changedDaysAgo: (days: number) => `${days} days ago`,
    changedWeeksAgo: (weeks: number) =>
      weeks === 1 ? "1 week ago" : `${weeks} weeks ago`,
    changedMonthsAgo: (months: number) =>
      months === 1 ? "1 month ago" : `${months} months ago`,
    changedYearsAgo: (years: number) =>
      years === 1 ? "1 year ago" : `${years} years ago`,
    changePin: "Change app PIN",
    changePinDetail: "4 digits · for unlocking and payments",
    preferencesLabel: "App lock and balances",
    lockOnLeave: "Lock app when I leave it",
    lockOnLeaveDetail: "After 1 minute",
    hideBalances: "Hide balances on home",
    hideBalancesDetail: "Tap to reveal amounts",
    devicesHeading: "SIGNED-IN DEVICES",
    devicesLoading: "Loading signed-in devices",
    thisPhone: (deviceLabel: string) => `${deviceLabel} · this phone`,
    activeNow: "active now",
    deviceDetail: (place: string | null, lastActive: string) =>
      place ? `${place} · ${lastActive}` : lastActive,
    minutesAgo: (minutes: number) =>
      minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`,
    hoursAgo: (hours: number) =>
      hours === 1 ? "1 hour ago" : `${hours} hours ago`,
    daysAgo: (days: number) => (days === 1 ? "1 day ago" : `${days} days ago`),
    current: "Current",
    signOut: "Sign out",
    signOutDeviceLabel: (deviceLabel: string) => `Sign out ${deviceLabel}`,
    signedOut: (deviceLabel: string) => `${deviceLabel} was signed out.`,
    signOutFailed: (deviceLabel: string) =>
      `Couldn’t sign out ${deviceLabel}. Try again.`,
    devicesFailed: "We couldn’t load your devices.",
    duressTitle: "Duress PIN (coming soon).",
    duressBody:
      " A second PIN that looks normal but silently alerts estate security.",
    pinChanged: "App PIN changed",
  },

  /** 53 · Change password (ChangePassword.dc.html) */
  changePassword: {
    title: "Change password",
    intro: "We’ll ask for your app PIN before saving.",
    currentPassword: "Current password",
    forgotIt: "Forgot it?",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    strengthLabel: "Password strength",
    strength: {
      weak: "Weak",
      fair: "Fair",
      good: "Good",
      strong: "Strong",
    },
    signOutOthers: "Sign out of other phones",
    signOutOthersDetail: "Recommended if you think someone knows your password",
    submit: "Update password",
    pinSheetTitle: "Confirm it’s you",
    wrongCurrentPassword: "That password doesn’t match.",
    mismatch: "Passwords don’t match.",
    sameAsCurrent: "Choose a password you haven’t used here before.",
    reused: "You’ve used that password before. Choose a new one.",
    // Not designed: the reset flow lives on the signed-out side of the app.
    forgotSheetTitle: "Reset your password?",
    forgotSheetBody:
      "You’ll be signed out. On the sign-in screen, tap “Forgot password?” and we’ll send a code to your phone.",
    forgotSheetConfirm: "Sign out and reset",
    forgotSheetCancel: "Stay here",
  },

  /** 54 · Password updated (PasswordChanged.dc.html) */
  passwordChanged: {
    heading: "Password updated",
    signedOutSentence: (phoneCount: number | undefined) =>
      phoneCount === undefined
        ? "You’ve been signed out of your other phones."
        : phoneCount === 1
          ? "You’ve been signed out of 1 other phone."
          : `You’ve been signed out of ${phoneCount} other phones.`,
    smsSentence: (phoneMasked: string) =>
      `We sent a confirmation SMS to ${phoneMasked}.`,
    smsSentenceNoPhone: "We sent a confirmation SMS to your phone.",
    changedLabel: "Changed",
    otherPhonesLabel: "Other phones",
    signedOut: "Signed out",
    stillSignedIn: "Still signed in",
    backToSecurity: "Back to security",
  },

  /** Not designed (G-02): keypad of 04 · Unlock (AppLock.dc.html), light theme */
  changePin: {
    title: "Change app PIN",
    currentHeading: "Enter your current PIN",
    newHeading: "Enter a new PIN",
    confirmHeading: "Enter it again to confirm",
    usePasswordInstead: "Use password instead",
    usePinInstead: "Use PIN instead",
    passwordHeading: "Enter your password",
    passwordLabel: "Password",
    passwordContinue: "Continue",
    wrongPin: (triesLeft: number | undefined) =>
      `That PIN doesn't match.${triesLeftText(triesLeft)}`,
    locked: "PIN locked. Use your password instead.",
    wrongPassword: "That password doesn’t match.",
    mismatch: "Those PINs don't match. Try again.",
    weak: "Choose a PIN that's harder to guess.",
    sameAsOld: "Choose a different PIN.",
    checking: "Checking your PIN",
    saving: "Saving your PIN",
  },

  /** 55 · Change phone number (ChangePhone.dc.html) */
  changePhone: {
    title: "Phone number",
    intro:
      "Your phone number is how you sign in and how guards reach you. Your landlord and estate are told about the change.",
    currentNumber: "Current number",
    newNumber: "New number",
    sendCode: "Send code",
    sameNumber: "That’s your current number.",
    phoneInUse: "That number already has a Gatepass account.",
    codeIntroBefore: "Enter the code we sent to ",
    codeIntroAfter: ".",
    verify: "Verify new number",
    tooManyCodes: "Too many wrong codes. Send a new code to try again.",
  },

  /** 56 · Phone number changed (PhoneChanged.dc.html) */
  phoneChanged: {
    heading: "Number changed",
    body: (phone: string, estateName: string) =>
      estateName
        ? `Sign in with ${phone} from now on. Your landlord, household and ${estateName} security have the new number.`
        : `Sign in with ${phone} from now on. Your landlord, household and estate security have the new number.`,
    backToSettings: "Back to settings",
  },
} as const;
