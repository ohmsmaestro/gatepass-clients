import type { Schema } from "@gatepass/api-client";
import { formatNaira, parseNairaInput, todayDayKey } from "@gatepass/core";
import { z } from "zod";
import type { RecordedEntrySnapshot } from "../../../navigation/route-parameters/ledger";
import { copy } from "../../../shared/copy/en";

export type TenancySummary = Schema<"LandlordTenancySummary">;
export type OpenCharge = Schema<"LandlordOpenCharge">;
export type OffAppPayment = Schema<"LandlordOffAppPayment">;
export type OffAppMethod = Schema<"LandlordOffAppMethod">;

/**
 * 130 · Record an off-app payment: amount, method and date. The amount is
 * whole naira as typed (`900,000`); the date a `YYYY-MM-DD` day key, `null`
 * while empty. Tenant, charge and proof are kept beside the form.
 */
export const recordPaymentFormSchema = z
  .object({
    amountText: z.string(),
    method: z.enum(["CASH", "TRANSFER", "CHEQUE"]),
    receivedOn: z.string().nullable(),
  })
  .superRefine((formValues, refinement) => {
    const amountKobo = parseNairaInput(formValues.amountText);
    if (amountKobo === null || amountKobo <= 0) {
      refinement.addIssue({
        code: "custom",
        path: ["amountText"],
        message: copy.s130.amountRequired,
      });
    }
    if (formValues.receivedOn === null) {
      refinement.addIssue({
        code: "custom",
        path: ["receivedOn"],
        message: copy.s130.dateRequired,
      });
    } else if (formValues.receivedOn > todayDayKey()) {
      refinement.addIssue({
        code: "custom",
        path: ["receivedOn"],
        message: copy.s130.dateInFuture,
      });
    }
  });

export type RecordPaymentFormValues = z.infer<typeof recordPaymentFormSchema>;

/** "Cash" | "Transfer" | "Cheque", in the artboard's order. */
export const OFF_APP_METHOD_OPTIONS: readonly {
  value: OffAppMethod;
  label: string;
}[] = [
  { value: "CASH", label: copy.s130.methods.CASH },
  { value: "TRANSFER", label: copy.s130.methods.TRANSFER },
  { value: "CHEQUE", label: copy.s130.methods.CHEQUE },
];

/** An amount as the amount field shows it: `90000000` → `900,000`. */
export function amountTextFromKobo(amountKobo: number): string {
  return formatNaira(amountKobo).replace(/[^\d.,]/g, "");
}

/** What the form opens with: cash, received today, the charge's balance. */
export function recordPaymentDefaultValues(
  charge: OpenCharge | null,
): RecordPaymentFormValues {
  return {
    amountText: charge === null ? "" : amountTextFromKobo(charge.balanceKobo),
    method: "CASH",
    receivedOn: todayDayKey(),
  };
}

/** The tenants the picker offers: those with something owing. */
export function tenanciesOwing(
  tenancies: readonly TenancySummary[],
): TenancySummary[] {
  return tenancies.filter(
    (tenancy) => tenancy.owingKobo > 0 && tenancy.openCharges.length > 0,
  );
}

/** The charge the form starts on: the one asked for, otherwise the first open one. */
export function startingCharge(
  tenancy: TenancySummary,
  requestedChargeId: string | undefined,
): OpenCharge | null {
  return (
    tenancy.openCharges.find(
      (openCharge) => openCharge.chargeId === requestedChargeId,
    ) ??
    tenancy.openCharges[0] ??
    null
  );
}

/** Whether the typed amount is more than what the charge still owes. */
export function exceedsChargeBalance(
  amountText: string,
  charge: OpenCharge | null,
): boolean {
  const amountKobo = parseNairaInput(amountText);
  return (
    charge !== null && amountKobo !== null && amountKobo > charge.balanceKobo
  );
}

interface RecordPaymentSelection {
  tenancyId: string;
  chargeId: string;
  proofFileId: string | undefined;
}

/** The request for valid form values; `null` when the amount or date is missing. */
export function offAppPaymentRequestFromForm(
  formValues: RecordPaymentFormValues,
  selection: RecordPaymentSelection,
): Schema<"LandlordRecordOffAppPaymentRequest"> | null {
  const amountKobo = parseNairaInput(formValues.amountText);
  if (
    amountKobo === null ||
    amountKobo <= 0 ||
    formValues.receivedOn === null
  ) {
    return null;
  }
  return {
    tenancyId: selection.tenancyId,
    chargeId: selection.chargeId,
    amountKobo,
    method: formValues.method,
    receivedOn: formValues.receivedOn,
    ...(selection.proofFileId === undefined
      ? {}
      : { proofFileId: selection.proofFileId }),
  };
}

/** What the waiting card of 130 shows about a record. */
export interface WaitingRecord {
  offAppPaymentId: string;
  tenantName: string;
  unitLabel: string;
  amountKobo: number;
  method: OffAppMethod;
  /** `YYYY-MM-DD`. */
  receivedOn: string;
  status: Schema<"LandlordOffAppStatus">;
  /** The tenant has not answered: the entry can still be withdrawn. */
  isWithdrawable: boolean;
  /** When it was recorded; absent for a card drawn from the ledger row. */
  recordedAt?: string;
}

/** The waiting card of a record as the platform answers it. */
export function waitingRecordFromPayment(
  offAppPayment: OffAppPayment,
): WaitingRecord {
  return {
    offAppPaymentId: offAppPayment.id,
    tenantName: offAppPayment.tenantName,
    unitLabel: offAppPayment.unitLabel,
    amountKobo: offAppPayment.amountKobo,
    method: offAppPayment.method,
    receivedOn: offAppPayment.receivedOn,
    status: offAppPayment.status,
    isWithdrawable: offAppPayment.withdrawable,
    recordedAt: offAppPayment.recordedAt,
  };
}

/**
 * The waiting card from what the ledger row showed, for a record that
 * cannot be read: the row was "Awaiting tenant", so it can be withdrawn.
 */
export function waitingRecordFromSnapshot(
  offAppPaymentId: string,
  recordedEntry: RecordedEntrySnapshot,
): WaitingRecord {
  return {
    offAppPaymentId,
    ...recordedEntry,
    status: "AWAITING_TENANT",
    isWithdrawable: true,
  };
}

/**
 * What the tenant will still owe in all once they confirm: a preview of
 * what was typed, for "their balance drops to ₦200,000". It starts from
 * the same figure as "Owes ₦…" on the tenant row, so a tenant who also
 * owes a deposit is not told their balance drops to ₦0.
 */
export function balanceAfterConfirmation(
  owingBeforeKobo: number,
  recordedAmountKobo: number,
): number {
  return Math.max(0, owingBeforeKobo - recordedAmountKobo);
}
