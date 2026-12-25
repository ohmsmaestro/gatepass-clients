/**
 * Copy for 137 · Landlord account (LandlordAccount.dc.html), 140 · Profile (LandlordEditProfile.dc.html), 141 · Landlord profile saved (LandlordProfileSaved.dc.html), 142 · Settings (LandlordSettings.dc.html) and 149 · Sign out (LandlordSignOut.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const accountCopy = {
  s137: {
    title: "Account",
    // Proposed: read once by screen readers while a sub-line loads.
    loadingDetail: "Loading",
    edit: "Edit",
    // Proposed: screen-reader label of "Edit".
    editProfile: "Edit profile",
    bvnVerified: "✓ BVN verified",
    ninVerified: "✓ NIN verified",
    verifyIdentity: "Verify identity",
    // Proposed: screen-reader hint of the estate pill that switches account.
    switchAccountHint: "Switch account",
    money: "Money",
    payoutAccount: "Payout account",
    payoutAccountDetail: (maskedAccount: string, schedule: string | null) =>
      schedule ? `${maskedAccount} · ${schedule}` : maskedAccount,
    payoutSchedule: {
      NEXT_DAY: "next business day",
      // Proposed.
      WEEKLY: "weekly",
      // Proposed.
      MONTHLY: "monthly",
    },
    payoutNotSetUp: "Not set up",
    settlements: "Settlements",
    paidOutInMonth: (amount: string, monthName: string) =>
      `${amount} paid out in ${monthName}`,
    tenantsAndTeam: "Tenants & team",
    automaticReminders: "Automatic reminders",
    remindersOnFor: (tenantCount: number) =>
      tenantCount === 1 ? "On for 1 tenant" : `On for ${tenantCount} tenants`,
    // Proposed: every reminder switch is off.
    remindersOffDetail: "No reminders are being sent",
    on: "On",
    off: "Off",
    tenantInvites: "Tenant invites",
    invitesWaiting: (inviteCount: number) => `${inviteCount} waiting`,
    invitesExpired: (inviteCount: number) => `${inviteCount} expired`,
    // Proposed: no invite is waiting or expired.
    invitesNone: "None waiting",
    caretakers: "Caretakers",
    caretakersNone: "None yet",
    caretakerDetail: (firstName: string, permissionsLabel: string) =>
      permissionsLabel ? `${firstName} · ${permissionsLabel}` : firstName,
    // Proposed: more than one caretaker.
    caretakerAndMore: (firstName: string, otherCount: number) =>
      `${firstName} + ${otherCount} more`,
    // Proposed: several caretakers and no name from the platform.
    caretakerCount: (caretakerCount: number) =>
      caretakerCount === 1 ? "1 caretaker" : `${caretakerCount} caretakers`,
    /** "can record cash"; several are joined: "can record cash, invite tenants". */
    caretakerCan: (permissionPhrases: readonly string[]) =>
      `can ${permissionPhrases.join(", ")}`,
    caretakerPermissionPhrase: {
      RECORD_CASH: "record cash",
      // Proposed.
      INVITE_TENANTS: "invite tenants",
      // Proposed.
      SEE_LEDGER: "see the ledger",
    },
    settings: "Settings",
    settingsDetail: "Notifications, password, support, legal, sign out",
    caretakerFor: (landlordName: string) =>
      `You’re a caretaker for ${landlordName}`,
    // Proposed: the lines of the caretaker card.
    caretakerAbility: {
      PORTFOLIO: "See the properties you look after",
      RECORD_CASH: "Record cash and transfer payments",
      INVITE_TENANTS: "Invite tenants",
      SEE_LEDGER: "See the ledger",
    },
    // Proposed.
    caretakerAbilitiesNote: "The landlord decides what you can do.",
  },
  s140: {
    title: "Profile",
    changePhoto: "Change photo",
    photoNote: "Tenants see this on invites and receipts",
    firstName: "First name",
    lastName: "Last name",
    nameFromBvn: "Your name comes from your BVN so tenants can trust it.",
    nameFromNin: "Your name comes from your NIN so tenants can trust it.",
    // Proposed: a caretaker's name is not from an identity check.
    nameLockedCaretaker: "To change your name, contact support.",
    phoneNumber: "Phone number",
    phoneHelper: "To change your number, contact support.",
    email: "Email (optional)",
    emailHelper: "Monthly statements and receipts go here.",
    // Proposed.
    emailInvalid: "Enter a valid email address",
    saveChanges: "Save changes",
    profileUpdated: "Profile updated",
    // Proposed: `PROFILE_FIELD_LOCKED`.
    fieldLocked: "That detail can’t be changed here. Contact support.",
    // Proposed: `FILE_NOT_USABLE` on `photoFileId`.
    photoNotUsable: "We couldn’t use that photo. Choose it again.",
    // Not designed: the photo source sheet (TICKETS LND-221).
    photoSheetTitle: "Change photo",
    takePhoto: "Take photo",
    chooseFromLibrary: "Choose from library",
    removePhoto: "Remove photo",
    // Proposed: screen-reader label of the retry beside a failed upload.
    retryPhotoUpload: "Retry photo upload",
    // Proposed.
    photoUploading: "Uploading photo…",
    // Proposed.
    photoUploadFailed: "The photo didn’t upload.",
    // Proposed.
    photoTooLarge: "This photo is larger than 5 MB.",
    // Proposed.
    photoWrongType: "Use a JPG or PNG photo.",
    // Proposed.
    cameraAccessNeeded: "Allow camera access in your phone’s settings.",
    // Proposed.
    libraryAccessNeeded: "Allow photo access in your phone’s settings.",
    // Proposed: screen-reader label of the avatar.
    profilePhoto: "Profile photo",
  },
  s141: {
    heading: "Profile updated",
    body: "Your monthly statements and receipts will go to your new email.",
    bodyEmailRemoved: "You won’t get statements and receipts by email.",
    backToAccount: "Back to account",
  },
  s142: {
    title: "Settings",
    preferences: "Preferences",
    notifications: "Notifications",
    notificationsDetail: "Payments, disputes, tenants",
    changePassword: "Change password",
    lastChanged: (age: string) => `Last changed ${age}`,
    /** "2 months ago" after "Last changed". */
    age: {
      today: "today",
      yesterday: "yesterday",
      daysAgo: (dayCount: number) => `${dayCount} days ago`,
      weeksAgo: (weekCount: number) =>
        weekCount === 1 ? "1 week ago" : `${weekCount} weeks ago`,
      monthsAgo: (monthCount: number) =>
        monthCount === 1 ? "1 month ago" : `${monthCount} months ago`,
      yearsAgo: (yearCount: number) =>
        yearCount === 1 ? "1 year ago" : `${yearCount} years ago`,
    },
    supportAndLegal: "Support & legal",
    help: "Help & support",
    helpDetail: "Chat, call, common questions",
    privacyPolicy: "Privacy policy",
    privacyPolicyDetail: "How we handle your and your tenants’ data",
    terms: "Terms & conditions",
    termsDetail: "Landlord terms of use",
    signOut: "Sign out",
    signedInAs: (fullName: string, deviceLabel: string) =>
      `Signed in as ${fullName} · ${deviceLabel}`,
    thisPhone: "this phone",
    footer: (version: string) => `Gatepass ${version} · Made for Lagos homes`,
  },
  s149: {
    sheetLabel: "Sign out",
    heading: (firstName: string) =>
      firstName ? `Sign out, ${firstName}?` : "Sign out?",
    identity: (maskedPhone: string, estateName: string) =>
      [maskedPhone, estateName].filter(Boolean).join(" · "),
    keepsRunning: "Keeps running while you’re out",
    rentStillSettles: (maskedAccount: string) =>
      `Rent still settles to ${maskedAccount}`,
    nextPayout: (amount: string, when: string) =>
      `Next payout ${amount} ${when}`,
    payoutToday: "today",
    payoutTomorrow: "tomorrow",
    // Proposed: a payout further away than tomorrow.
    payoutOn: (dayAndMonth: string) => `on ${dayAndMonth}`,
    remindersKeepGoing: "Automatic reminders keep going",
    tenantsOnSchedule: (tenantCount: number) =>
      tenantCount === 1
        ? "1 tenant on schedule"
        : `${tenantCount} tenants on schedule`,
    alertsStop: "Payment and dispute alerts stop on this phone",
    staySignedIn: "Stay signed in",
    signOut: "Sign out",
    footnote: "Sign back in with your phone number and password",
  },
};
