/** Parameters of the payout routes inside the main app (133–135). */
export type PayoutRouteParameters = {
  PayoutAccount: undefined;
  /** The save response, so 134 renders without a request. */
  PayoutChanged: {
    bankName: string;
    lastFourDigits: string;
    accountName: string;
    /** ISO 8601 timestamp the hold ends; absent when no hold started. */
    payoutsResumeAt?: string;
  };
  /** `month` is `YYYY-MM`; the current month by default. */
  Settlements: { month?: string } | undefined;
};
