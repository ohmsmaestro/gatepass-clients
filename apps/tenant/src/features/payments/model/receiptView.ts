import { formatDate, formatNaira } from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { Receipt } from "../api/paymentsApi";

/** "Rent · 2026", or "Rent · 2027 + 1 more" when one receipt covers several bills. */
export function receiptPurposeOf(receipt: Receipt): string {
  const [firstLine, ...otherLines] = receipt.covers;
  if (firstLine === undefined) {
    return receipt.reference;
  }
  return otherLines.length === 0
    ? firstLine.label
    : copy.payments.receipt.purposeMany(firstLine.label, otherLines.length);
}

/** "Emeka Okafor · GTBank •••• 4821" */
export function payeeLineOf(receipt: Receipt): string {
  return [receipt.payee.name, receipt.payee.bankMasked]
    .filter(Boolean)
    .join(" · ");
}

/** A payment the landlord recorded outside the app and the tenant confirmed. */
export function isOffAppReceipt(receipt: Receipt): boolean {
  return (
    receipt.method === "CASH" ||
    receipt.method === "TRANSFER" ||
    receipt.method === "CHEQUE"
  );
}

/**
 * A receipt that covers estate bills only (service charge, levies). Such a
 * payment cannot be reported to the landlord: the platform refuses the
 * report (`VALIDATION_FAILED`, `subjectId`, issue `ESTATE_BILL`).
 */
export function isEstateBillReceipt(receipt: Receipt): boolean {
  return (
    receipt.covers.length > 0 &&
    receipt.covers.every(
      (line) => line.kind === "SERVICE_CHARGE" || line.kind === "LEVY",
    )
  );
}

/** A receipt whose payment was reversed or refunded; it stays readable. */
export function isVoidedReceipt(receipt: Receipt): boolean {
  return receipt.status === "VOIDED";
}

/**
 * The "Covers" row: the rent period ("6 Jan 2026 – 5 Jan 2027") when the
 * receipt covers rent, else "Paid until …", else the bills by name.
 */
export function receiptCoversOf(receipt: Receipt): string {
  const words = copy.payments.receipt;
  if (receipt.coversFrom && receipt.coversTo) {
    return words.coversPeriod(
      formatDate(receipt.coversFrom),
      formatDate(receipt.coversTo),
    );
  }
  if (receipt.paidUntil !== null) {
    return words.paidUntil(formatDate(receipt.paidUntil));
  }
  return receipt.covers.map((line) => line.label).join(", ");
}

/** "Bank transfer", or "Cash · confirmed by both" for a recorded payment. */
export function receiptMethodOf(receipt: Receipt): string {
  const methodName = copy.payments.methods.offAppName[receipt.method];
  return isOffAppReceipt(receipt)
    ? copy.payments.receipt.cashMethod(methodName)
    : methodName;
}

/** The words shared with a receipt: what was paid, how much, the reference and the public check link. */
export function receiptShareMessage(receipt: Receipt): string {
  return copy.payments.receipt.shareMessage(
    receiptPurposeOf(receipt),
    formatNaira(receipt.amountKobo),
    receipt.reference,
    receipt.verifyUrl,
  );
}
