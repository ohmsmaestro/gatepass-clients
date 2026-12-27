import type { Schema } from "@gatepass/api-client";

/**
 * What the ledger row knows about an off-app record, passed along so the
 * waiting card can be drawn while the record itself cannot be read
 * (TICKETS LND-188, gap G-08).
 */
export interface RecordedEntrySnapshot {
  tenantName: string;
  unitLabel: string;
  amountKobo: number;
  method: Schema<"LandlordOffAppMethod">;
  /** `YYYY-MM-DD`. */
  receivedOn: string;
}

/** Parameters of the ledger routes (128–130). */
export type LedgerRouteParameters = {
  Ledger: undefined;
  /**
   * `isPaidToEstate`: the receipt is the landlord's own payment of an
   * estate bill, opened from its ledger row (`paidToEstate`).
   */
  Receipt: { reference: string; isPaidToEstate?: boolean };
  /**
   * With `tenancyId` the tenant is preselected, with `chargeId` the charge.
   * `offAppPaymentId` opens the waiting card of a record sent earlier
   * (from the ledger row), with `recordedEntry` as what the row showed.
   */
  RecordPayment:
    | {
        tenancyId?: string;
        chargeId?: string;
        offAppPaymentId?: string;
        recordedEntry?: RecordedEntrySnapshot;
      }
    | undefined;
};
