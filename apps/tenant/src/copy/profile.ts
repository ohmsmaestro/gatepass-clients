/**
 * 48 · Me and settings, 49 · Settings, 50 · Personal details, 51 · Details saved, 66 · Sign out. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */

function peopleCount(count: number): string {
  return count === 1 ? "1 person" : `${count} people`;
}

export const profileCopy = {
  /** 48 · Me and settings (Profile.dc.html) */
  me: {
    title: "Me",
    tenantSubtitle: (unitLabel: string, estateName: string) =>
      `Tenant · ${unitLabel}, ${estateName}`,
    householdSubtitle: (unitLabel: string, estateName: string) =>
      `Household · ${unitLabel}, ${estateName}`,
    settingsLabel: "Settings",
    edit: "Edit",
    editLabel: (fullName: string) => `${fullName}. Edit personal details`,

    glanceHeading: "At a glance",
    glanceLoadingLabel: "Loading your summary",
    householdLabel: "Household",
    householdUnit: (count: number) => (count === 1 ? "person" : "people"),
    activePassesLabel: "Active passes",
    insideNow: (count: number) => `${count} inside now`,
    rentDueLabel: "Rent due",
    rentDueDays: (days: number) => (days === 1 ? "1 day" : `${days} days`),
    // Not designed: the due day itself and a date already past.
    rentDueToday: "Today",
    rentOverdue: "Overdue",
    notKnown: "—",

    homeHeading: "Your home",
    tenancy: "Tenancy",
    tenancyCoSigned: (landlordName: string) =>
      `Co-signed with ${landlordName}`,
    // Not designed: the two other agreement states (TEN-165).
    tenancyConfirmed: (landlordName: string) =>
      `Confirmed with ${landlordName}`,
    tenancyAwaitingSignature: "Awaiting your signature",
    tenancyFallback: "Rent, terms and agreement",
    household: "Household",
    membersCanMakePasses: (count: number) =>
      count === 1
        ? "1 member can make passes"
        : `${count} members can make passes`,
    // Not designed: a home with nobody else in it yet.
    householdOnlyYou: "Add the people who live with you",
    householdMemberDetail: "People who live here",
    visitLog: "Visit log",
    visitLogDetail: "Every entry to your unit",
    joinAnotherHome: "Join another home",
    joinAnotherHomeDetail: "Use an invite from another landlord",

    preferencesHeading: "Preferences",
    whatsAppReminders: "WhatsApp reminders",
    whatsAppRemindersDetail: "Rent, bills and arrivals",
    // Not designed: a member who gets no rent or bill reminders.
    whatsAppRemindersMemberDetail: "Arrivals and gate alerts",
    whatsAppSaveFailed: "We couldn’t save that. Try again.",
    allSettings: "All settings",
    allSettingsDetail: "Password, phone, notifications",

    dataHeading: "Your data",
    downloadMyData: "Download my data",
    downloadMyDataDetail: "Payments, passes and receipts",
    privacy: "Privacy",
    privacyDetail: "Who sees what · NDPA rights",
    deleteAccount: "Delete account",
    deleteAccountDetail: "Receipts are kept as the law requires",
    signOut: "Sign out",

    /** Confirm sheet before the export (TEN-190, TEN-206). */
    exportSheetTitle: "Prepare a copy of your data?",
    exportSheetBody:
      "We’ll send a download link within 24 hours. The link works for 7 days.",
    exportSheetConfirm: "Prepare my data",
    exportSheetCancel: "Not now",
  },

  /** 49 · Settings (Settings.dc.html) */
  settings: {
    title: "Settings",
    accountEyebrow: "ACCOUNT",
    personalDetails: "Personal details",
    personalDetailsDetail: "Name, photo, email",
    phoneNumber: "Phone number",
    passwordAndSecurity: "Password & security",
    passwordAndSecurityDetail: "Password, app PIN, devices",
    homeEyebrow: "HOME",
    householdMembers: "Household members",
    householdPeople: peopleCount,
    tenancy: "Tenancy",
    tenancyCoSigned: (unitLabel: string) => `${unitLabel} · co-signed`,
    // Not designed: the two other agreement states (TEN-165).
    tenancyConfirmed: (unitLabel: string) => `${unitLabel} · confirmed`,
    tenancyAwaitingSignature: (unitLabel: string) =>
      `${unitLabel} · awaiting your signature`,
    appEyebrow: "APP",
    notifications: "Notifications",
    notificationsDetail: "Push, WhatsApp, SMS",
    privacyAndSupportEyebrow: "PRIVACY & SUPPORT",
    privacyAndData: "Privacy & data",
    privacyAndDataDetail: "Consents, download, retention",
    helpAndSupport: "Help & support",
    helpAndSupportDetail: "FAQs, chat, call",
    termsAndPolicies: "Terms & policies",
    termsAndPoliciesDetail: "Terms, privacy notice, licences",
    signOut: "Sign out",
    signedInAs: (fullName: string, deviceName: string) =>
      `Signed in as ${fullName} · ${deviceName}`,
    signedInAsNoDevice: (fullName: string) => `Signed in as ${fullName}`,
    version: (version: string, buildNumber: string) =>
      `Gatepass ${version} (build ${buildNumber})`,
    versionNoBuild: (version: string) => `Gatepass ${version}`,

    /** The list "Terms & policies" opens (PRD TEN-FR-091, Q-B24). */
    legalSheetTitle: "Terms & policies",
    legalTerms: "Terms",
    legalPrivacyNotice: "Privacy notice",
    legalLicences: "Licences",
  },

  /** 50 · Personal details (EditProfile.dc.html) */
  editProfile: {
    title: "Personal details",
    photoLabel: "Profile photo",
    changePhoto: "Change photo",
    firstName: "First name",
    lastName: "Last name",
    email: "Email (for receipts, optional)",
    guardDisplayName: "Shown to guards as",
    guardDisplayNameHelper: "Guards see your first name and unit only.",
    saveChanges: "Save changes",

    // Not designed: the photo source sheet and the upload states (TEN-192).
    photoSheetTitle: "Change photo",
    takePhoto: "Take a photo",
    chooseFromLibrary: "Choose from your photos",
    photoUploading: "Uploading your photo",
    photoTooLarge: "That file is too big (max 5 MB).",
    photoWrongType: "Use a photo (JPG or PNG).",
    photoPermissionDenied:
      "Gatepass can’t open your photos. Allow access in your phone’s settings.",
    photoUploadFailed: "We couldn’t upload that photo. Try again.",
    photoReady: "New photo ready. Save changes to keep it.",

    // Not designed: validation words (TEN-192).
    firstNameRequired: "Enter your first name",
    lastNameRequired: "Enter your last name",
    nameTooLong: "Use 40 characters or fewer",
    emailInvalid: "Enter a valid email address",
    guardDisplayNameRequired: "Enter the name guards should see",
    guardDisplayNameTooLong: "Use 20 characters or fewer",
    changedElsewhere: "This changed elsewhere. Check and try again.",
  },

  /** 51 · Details saved (ProfileSaved.dc.html) */
  profileSaved: {
    heading: "Details updated",
    body: "Your new details show on receipts and to your household straight away.",
    backToSettings: "Back to settings",
  },

  /** 66 · Sign out (SignOut.dc.html) */
  signOut: {
    sheetLabel: "Sign out",
    heading: (firstName: string) => `Sign out, ${firstName}?`,
    headingNoName: "Sign out?",
    accountLine: (phoneMasked: string, unitLabel: string, estateName: string) =>
      `${phoneMasked} · ${unitLabel}, ${estateName}`,
    keepsWorkingHeading: "KEEPS WORKING WHILE YOU’RE OUT",
    activePassesTitle: (count: number) =>
      count === 1
        ? "Your active pass still opens the gate"
        : `Your ${count} active passes still open the gate`,
    /** "Kemi, Mama Ada and Musa can still get in"; first three names, then "and N more". */
    activePassesDetail: (names: readonly string[], moreCount: number) => {
      if (names.length === 0) {
        return "Your guests can still get in";
      }
      const listedNames =
        moreCount > 0
          ? `${names.join(", ")} and ${moreCount} more`
          : names.length === 1
            ? (names[0] ?? "")
            : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1] ?? ""}`;
      return `${listedNames} can still get in`;
    },
    receiptsTitle: "Receipts and rent history stay saved",
    receiptsDetail: "Everything is there when you sign back in",
    alertsStop: "Gate requests and arrival alerts stop on this phone",
    unsyncedPasses: (count: number) =>
      count === 1
        ? "1 pass hasn't synced yet. Connect first, or it will be lost."
        : `${count} passes haven't synced yet. Connect first, or they will be lost.`,
    staySignedIn: "Stay signed in",
    signOut: "Sign out",
    signOutAnyway: "Sign out anyway",
    footnote: "Sign back in with your phone number and password",
  },
} as const;
