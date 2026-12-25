/**
 * 58 · Household members, the member sheet, 59 · Member invited. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */
export const householdCopy = {
  /** 58 · Household members (Household.dc.html) */
  list: {
    title: "Household",
    intro:
      "People who live with you can create passes and answer the gate with their own login. Only you can pay rent.",
    listLabel: "Household members",
    loadingLabel: "Loading your household",
    errorTitle: "We couldn’t load your household",
    ownerName: (fullName: string) => `${fullName} (you)`,
    ownerRole: "Tenant on the tenancy",
    /** "Spouse · +234 805 ••• 2210" */
    memberRole: (relationship: string, phoneMasked: string | null) =>
      phoneMasked ? `${relationship} · ${phoneMasked}` : relationship,
    /** "Invited · +234 809 ••• 1934" */
    invitedRole: (phoneMasked: string | null) =>
      phoneMasked ? `Invited · ${phoneMasked}` : "Invited",
    pill: {
      owner: "Owner",
      active: "Active",
      pending: "Pending",
    },
    chip: {
      PASSES: "Passes",
      RENT: "Pays rent & bills",
      GATE_REQUESTS: "Gate requests",
      BUY_POWER: "Buys power",
      VIEW_ONLY: "View only",
    },
    permissionsLabel: "Permissions",
    openMemberLabel: (name: string) => `${name}. Change permissions or remove`,
    addMember: "+ Add a member",
    needsInternet: "No internet",
  },

  /** 58 · Household members (Household.dc.html), form state */
  form: {
    heading: "Add a member",
    nameLabel: "Name",
    namePlaceholder: "Chiamaka Obi",
    nameRequired: "Enter their name",
    phoneLabel: "Phone number",
    relationshipLabel: "Relationship",
    relationship: {
      Spouse: "Spouse",
      Family: "Family",
      Flatmate: "Flatmate",
      Other: "Other",
    },
    relationshipRequired: "Choose how they’re related to you",
    canCreatePasses: "Can create passes",
    getsGateRequests: "Gets gate requests if I don't answer",
    sendInvite: "Send invite",
    cancel: "Cancel",
    alreadyMember: "That number is already in your household.",
    limitReached: "You can have up to 10 household members.",
  },

  /** Not designed (G-13): sheet over 58 · Household members (Household.dc.html) */
  memberSheet: {
    canCreatePasses: "Can create passes",
    getsGateRequests: "Gets gate requests if I don't answer",
    canBuyPower: "Can buy power",
    pendingNote: (expiryDay: string) => `Invite sent · expires ${expiryDay}`,
    pendingNoteExpired: "Their invite has expired.",
    resendInvite: "Resend invite",
    inviteResent: (firstName: string) => `Invite sent to ${firstName} again`,
    inviteNotResendable: "This invite can’t be sent again.",
    remove: "Remove from household",
    removeTitle: (firstName: string) => `Remove ${firstName}?`,
    removeBody: (unitLabel: string) =>
      unitLabel
        ? `They lose access to ${unitLabel} at once.`
        : "They lose access to your home at once.",
    removeConfirm: "Remove",
    keep: "Cancel",
    removed: (firstName: string) => `${firstName} was removed`,
    changedElsewhere: "This changed elsewhere. Check and try again.",
    notFound: "This person is no longer in your household.",
    loadingLabel: "Loading this member",
    needsInternet: "No internet",
  },

  /** 59 · Member invited (MemberInvited.dc.html) */
  invited: {
    heading: (firstName: string) => `Invite sent to ${firstName}`,
    bodyLead: "They’ll get a WhatsApp and SMS link.",
    bodyPasses: (unitLabel: string) =>
      unitLabel
        ? `Once they verify their number they can create passes for ${unitLabel}.`
        : "Once they verify their number they can create passes.",
    bodyGateRequests: (unitLabel: string) =>
      unitLabel
        ? `Once they verify their number they can answer the gate for ${unitLabel}.`
        : "Once they verify their number they can answer the gate.",
    bodyViewOnly: (unitLabel: string) =>
      unitLabel
        ? `Once they verify their number they can see who is expected at ${unitLabel}.`
        : "Once they verify their number they can see who is expected.",
    canCreatePassesLabel: "Can create passes",
    getsGateRequestsLabel: "Gets gate requests",
    yes: "Yes",
    no: "No",
    yesIfNoAnswer: "Yes, if you don’t answer",
    expiresLabel: "Invite expires",
    expiresInDays: (dayCount: number) =>
      dayCount === 1 ? "In 1 day" : `In ${dayCount} days`,
    expiresToday: "Today",
    backToHousehold: "Back to household",
  },
} as const;
