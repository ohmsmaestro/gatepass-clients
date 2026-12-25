/**
 * Copy for 138 · Caretakers (Caretakers.dc.html) and 139 · Caretaker invited (CaretakerAdded.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */

/** "Record cash, see ledger": the phrases joined, the first one capitalised. */
function sentenceList(phrases: readonly string[]): string {
  const joinedPhrases = phrases.join(", ");
  return joinedPhrases.charAt(0).toUpperCase() + joinedPhrases.slice(1);
}

const permissionRows = {
  RECORD_CASH: {
    title: "Record cash payments",
    detail: "Tenant still has to confirm",
  },
  INVITE_TENANTS: {
    title: "Invite tenants",
    detail: "Using terms you set per unit",
  },
  SEE_LEDGER: { title: "See the ledger", detail: "Amounts and receipts" },
};

export const teamCopy = {
  /** 138 · Caretakers (Caretakers.dc.html) */
  s138: {
    title: "Caretakers",
    loading: "Loading caretakers",
    listLabel: "Your caretakers",
    statusActive: "Active",
    statusInvited: "Invited",
    /** "Palm Estate · records cash, invites tenants" */
    summaryLine: (propertyNames: string, permissionPhrases: string) =>
      `${propertyNames} · ${permissionPhrases}`,
    // Proposed: a caretaker with no permission switched on.
    summaryNoPermissions: "can view only",
    addHeading: "Add a caretaker",
    addIntro:
      "Caretakers help run your properties. They can never withdraw money or change your payout account.",
    firstNameLabel: "First name",
    lastNameLabel: "Last name",
    phoneLabel: "Phone number",
    phoneHint: "They get a WhatsApp invite and sign in with this number",
    propertiesLabel: "Properties",
    permissionsHeading: "What they can do",
    permissionRows,
    lockedTitle: "Withdraw or change payout",
    lockedDetail: "Only you, always",
    send: "Send caretaker invite",
    // Proposed: validation messages; the design draws no error state.
    firstNameRequired: "Enter their first name",
    lastNameRequired: "Enter their last name",
    propertyRequired: "Choose at least one property",
    fieldInvalid: "Check this and try again.",
    phoneAlreadyMember: "This number is already a caretaker or member here.",
    tenantOfUnit:
      "This person is a tenant in one of these properties and can’t be its caretaker.",
    // Proposed: the landlord has no property yet, so there is nothing to choose.
    noProperties: "Add a property first, then invite a caretaker for it.",
    addProperty: "Add property",
    // Proposed: the property list failed to load under the form.
    propertiesFailed: "We couldn’t load your properties.",
  },

  /** Not designed: the caretaker manage sheet over 138 (TICKETS LND-204). */
  caretakerManage: {
    propertiesLabel: "Properties",
    permissionsHeading: "What they can do",
    save: "Save changes",
    // Proposed.
    saved: "Changes saved.",
    resend: "Resend invite",
    // Proposed.
    resent: (dayAndDate: string) => `Invite sent again. Expires ${dayAndDate}.`,
    // Proposed: the invite was accepted or cancelled meanwhile.
    notResendable: "This invite can’t be sent again.",
    remove: "Remove caretaker",
    removeTitle: (name: string) => `Remove ${name}?`,
    removeBody:
      "They lose access straight away. What they recorded stays in your ledger with their name.",
    // Proposed: the buttons of the two confirmations and their toasts.
    removeConfirm: "Remove",
    removeKeep: "Keep caretaker",
    removed: (name: string) => `${name} was removed.`,
    cancelInvite: "Cancel invite",
    cancelInviteTitle: (name: string) => `Cancel the invite to ${name}?`,
    cancelInviteBody: "The link in their message stops working.",
    cancelInviteConfirm: "Cancel invite",
    cancelInviteKeep: "Keep invite",
    inviteCancelled: "Invite cancelled.",
    // Proposed: the caretaker was removed on another phone meanwhile.
    gone: "This caretaker is no longer on your list.",
  },

  /** 139 · Caretaker invited (CaretakerAdded.dc.html) */
  s139: {
    heading: (firstName: string) => `Invite sent to ${firstName}`,
    body: "They can start once they accept. Every action they take shows in your ledger with their name.",
    properties: "Properties",
    can: "Can",
    canNothing: "Nothing yet",
    /** "Record cash, see ledger" */
    canList: (permissionPhrases: readonly string[]) =>
      sentenceList(permissionPhrases),
    permissionPhrases: {
      RECORD_CASH: "record cash",
      INVITE_TENANTS: "invite tenants",
      SEE_LEDGER: "see ledger",
    },
    cannot: "Can’t",
    cannotValue: "Withdraw or change payout",
    backToAccount: "Back to account",
  },
};
