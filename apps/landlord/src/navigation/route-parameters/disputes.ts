/** Parameters of the dispute routes (131–132). */
export type DisputesRouteParameters = {
  Dispute: { disputeId: string };
  /** The answered dispute, so 132 renders without a request. */
  DisputeResolved: {
    outcome: "CORRECT_RECORD" | "DISAGREE";
    caseReference: string;
    /** The corrected amount, or the landlord's record when disagreeing. */
    amountKobo: number;
    /** A payment made in the app: the whole of it went back to the tenant. */
    isRefundedWhole?: boolean;
    /** `null` when the case came without the tenant's name. */
    tenantFirstName: string | null;
  };
};
