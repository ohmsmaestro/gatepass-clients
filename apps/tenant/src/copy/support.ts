/**
 * 64 · Help & support and 65 · Support chat. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */
export const supportCopy = {
  /** 64 · Help & support (Help.dc.html) */
  help: {
    title: "Help & support",
    searchPlaceholder: "Search help",
    chatTitle: "Chat with us",
    chatDetail: (minutes: number) => `Replies in ~${minutes} min`,
    chatDetailOffline: "No internet",
    callTitle: "Call support",
    callDetailFallback: "8 am – 8 pm daily",
    callFailed: "We couldn’t open the dialler.",
    questionsHeading: "COMMON QUESTIONS",
    questionsLabel: "Common questions",
    /** Shown until the platform's list is loaded, and when it cannot be. */
    defaultQuestions: [
      "My guest’s code isn’t working",
      "I paid but it shows pending",
      "My token didn’t arrive",
      "My landlord hasn’t confirmed",
      "Report a guard or a security issue",
    ],
    noResultsLead: "No results.",
    noResultsLink: "Chat with us",
    loadingLabel: "Loading help",
    footerTerms: "Terms",
    footerPrivacy: "Privacy notice",
    footerLicences: "Licences",
    footerSeparator: " · ",
  },

  /** 65 · Support chat (SupportChat.dc.html) */
  chat: {
    genericName: "Gatepass support",
    genericInitials: "GP",
    agentName: (firstName: string) => `${firstName} · Gatepass support`,
    online: "Online",
    typicalReply: "Typically replies in ~3 min",
    today: "Today",
    emptyTitle: "How can we help?",
    emptyBody: "Send a message and we’ll reply here.",
    loadingLabel: "Loading your messages",
    errorTitle: "We couldn’t load your messages",
    attachLabel: "Attach",
    messageLabel: "Message",
    messagePlaceholder: "Type a message",
    sendLabel: "Send",
    offline: "No internet",
    sending: "Sending…",
    notSent: "Not sent. Tap to retry",
    photo: "Photo",
    photoAttached: "Photo attached",
    removePhoto: "Remove photo",
    attachTitle: "Add a photo",
    takePhoto: "Take a photo",
    choosePhoto: "Choose from photos",
    cancel: "Cancel",
    photoTooLarge: "That file is too big (max 5 MB).",
    photoWrongType: "Use a photo (JPG or PNG).",
    photoPermissionDenied:
      "Allow Gatepass to use your photos in your phone’s settings.",
    tokenDelivered: "Token delivered",
    tokenCopied: "Token copied",
    tokenCopyHint: "Hold to copy",
    yourMessageLabel: (text: string, time: string) =>
      `You, ${time}: ${text}`,
    supportMessageLabel: (text: string, time: string) =>
      `Support, ${time}: ${text}`,
    closed: "This conversation was closed. Send a message to start again.",
  },
} as const;
