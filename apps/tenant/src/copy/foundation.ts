/**
 * Words of the app shell: the PIN sheet, the global error handler, the
 * forced-update and no-home screens, the error boundary, link guards and
 * live-connection notices. None of it is designed; the strings come from
 * docs/01-tenant-app/TICKETS.md (TEN-103, TEN-107, TEN-113, TEN-119).
 */
export const foundationCopy = {
  /** The PIN sheet of 36 · Confirm payment (PaymentAuth.dc.html), titled per 53. */
  stepUp: {
    title: "Confirm it’s you",
    body: "Enter your app PIN",
    checking: "Checking your PIN",
    locked: "PIN locked. Try again later, or sign in again with your password.",
  },

  /** Global error handler (TEN-119, SYSTEM_DESIGN section 11). */
  errors: {
    accessDenied: "You don’t have access to that",
    changedElsewhere: "This changed elsewhere. Check and try again.",
    fieldInvalid: "Check this and try again.",
  },

  /** Root error boundary (TEN-119). */
  errorBoundary: {
    title: "Something went wrong",
    body: "Gatepass ran into a problem. Restart to carry on.",
    restart: "Restart",
  },

  /** Forced update (TEN-119, gap P-16). */
  forceUpdate: {
    title: "Update Gatepass",
    body: "This version is no longer supported.",
    update: "Update",
    openFailed:
      "We couldn’t open the store. Update Gatepass from your app store.",
  },

  /** No home left (TEN-107, TEN-203). */
  noHome: {
    title: (unitLabel: string) => `You no longer have access to ${unitLabel}`,
    titleNoUnit: "You no longer have access to your home",
    body: "Ask your landlord for a new invite, or join another home with an invite you already have.",
    joinAnotherHome: "Join another home",
    signOut: "Sign out",
    /** Toast when the active home is lost and the app moves to another one. */
    switched: (unitLabel: string) =>
      `You no longer have access to ${unitLabel}`,
  },

  /** Links and guarded routes (TEN-103, SYSTEM_DESIGN 9.3). */
  links: {
    noAccess: (unitLabel: string) =>
      unitLabel
        ? `You don’t have access to that for ${unitLabel}.`
        : "You don’t have access to that.",
  },
} as const;
