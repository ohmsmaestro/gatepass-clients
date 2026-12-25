import type { Schema } from "@gatepass/api-client";
import {
  addMonthsToDayKey,
  formatDayAndMonth,
  formatNaira,
  formatNairaInput,
  isNigerianPhone,
  normalizeNigerianPhone,
  parseNairaInput,
  RENT_PERIOD_MONTHS,
  splitIntoInstalments,
} from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

export type InviteRentFrequency = Schema<"LandlordRentFrequency">;
export type InvitePaymentPlan = Schema<"LandlordPaymentPlan">;
type InviteRequest = Schema<"LandlordCreateTenantInviteRequest">;

const KOBO_PER_NAIRA = 100;
const DEFAULT_INSTALMENT_COUNT = 2;
const MONTHS_PER_YEAR = RENT_PERIOD_MONTHS.YEARLY;

/** An optional amount field: empty, or an amount. */
const optionalAmount = z
  .string()
  .refine(
    (enteredText) =>
      enteredText.trim() === "" || parseNairaInput(enteredText) !== null,
    copy.s119.amountInvalid,
  );

/**
 * 119 · Invite a tenant. Amounts are the text as typed (with commas),
 * dates are `YYYY-MM-DD` day keys or empty, the phone is the national
 * number under the +234 prefix.
 */
export const inviteTenantFormSchema = z
  .object({
    unitId: z.string().min(1, copy.s119.unitRequired),
    firstName: z.string().trim().min(1, copy.s119.firstNameRequired),
    lastName: z.string().trim().min(1, copy.s119.lastNameRequired),
    phone: z.string().refine(isNigerianPhone, copy.common.phoneInvalid),
    email: z
      .string()
      .trim()
      .refine(
        (enteredText) =>
          enteredText === "" || z.email().safeParse(enteredText).success,
        copy.s119.emailInvalid,
      ),
    startsOn: z.string().min(1, copy.s119.startDateRequired),
    endsOn: z.string().min(1, copy.s119.endDateRequired),
    rentAmount: z
      .string()
      .refine(
        (enteredText) => (parseNairaInput(enteredText) ?? 0) > 0,
        copy.s119.rentRequired,
      ),
    frequency: z.enum(["YEARLY", "QUARTERLY", "MONTHLY"]),
    paymentPlan: z.enum(["FULL", "INSTALMENTS"]),
    firstPaymentDue: z.string().min(1, copy.s119.firstPaymentRequired),
    depositAmount: optionalAmount,
    serviceChargeAmount: optionalAmount,
    agencyLegalFeeAmount: optionalAmount,
    shareEstateRules: z.boolean(),
    alreadyPaidCurrentPeriod: z.boolean(),
  })
  .superRefine((formValues, refinement) => {
    if (
      formValues.startsOn !== "" &&
      formValues.endsOn !== "" &&
      formValues.endsOn <= formValues.startsOn
    ) {
      refinement.addIssue({
        code: "custom",
        path: ["endsOn"],
        message: copy.s119.endBeforeStart,
      });
    }
    if (
      formValues.startsOn !== "" &&
      formValues.firstPaymentDue !== "" &&
      formValues.firstPaymentDue < formValues.startsOn
    ) {
      refinement.addIssue({
        code: "custom",
        path: ["firstPaymentDue"],
        message: copy.s119.firstPaymentBeforeStart,
      });
    }
  });

export type InviteTenantFormValues = z.infer<typeof inviteTenantFormSchema>;

export const INVITE_TENANT_DEFAULT_VALUES: InviteTenantFormValues = {
  unitId: "",
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  startsOn: "",
  endsOn: "",
  rentAmount: "",
  frequency: "YEARLY",
  paymentPlan: "FULL",
  firstPaymentDue: "",
  depositAmount: "",
  serviceChargeAmount: "",
  agencyLegalFeeAmount: "",
  shareEstateRules: true,
  alreadyPaidCurrentPeriod: false,
};

export const INVITE_FREQUENCY_OPTIONS: readonly {
  value: InviteRentFrequency;
  label: string;
}[] = [
  { value: "YEARLY", label: copy.labels.rentFrequency.YEARLY },
  { value: "QUARTERLY", label: copy.labels.rentFrequency.QUARTERLY },
  { value: "MONTHLY", label: copy.labels.rentFrequency.MONTHLY },
];

export const INVITE_PAYMENT_PLAN_OPTIONS: readonly {
  value: InvitePaymentPlan;
  label: string;
}[] = [
  { value: "FULL", label: copy.labels.paymentPlan.FULL },
  { value: "INSTALMENTS", label: copy.labels.paymentPlan.INSTALMENTS },
];

/**
 * The default terms of the chosen unit, from the unit list and, once it
 * has loaded, the unit's full listing (fees and the instalment rule are
 * only there).
 */
export interface InviteUnitTerms {
  rentKobo: number;
  frequency: InviteRentFrequency;
  serviceChargeKobo: number;
  depositKobo: number;
  agencyFeeKobo: number;
  legalFeeKobo: number;
  /** `null` until the full listing has loaded. */
  instalmentsAllowed: boolean | null;
  instalmentCount: number;
}

/** The terms of a unit, or `null` when its rent has not been set. */
export function inviteUnitTerms(
  listingSummary: Schema<"LandlordListingSummary"> | undefined,
  fullListing: Schema<"LandlordUnitListing"> | null | undefined,
): InviteUnitTerms | null {
  if (fullListing?.rentKobo !== undefined) {
    return {
      rentKobo: fullListing.rentKobo,
      frequency: fullListing.rentFrequency,
      serviceChargeKobo: fullListing.serviceChargeKobo ?? 0,
      depositKobo: fullListing.depositKobo ?? 0,
      agencyFeeKobo: fullListing.agencyFeeKobo ?? 0,
      legalFeeKobo: fullListing.legalFeeKobo ?? 0,
      instalmentsAllowed: fullListing.instalmentsAllowed,
      instalmentCount: fullListing.instalmentCount,
    };
  }
  if (listingSummary) {
    return {
      rentKobo: listingSummary.rentKobo,
      frequency: listingSummary.rentFrequency,
      serviceChargeKobo: listingSummary.serviceChargeKobo,
      depositKobo: listingSummary.depositKobo,
      agencyFeeKobo: 0,
      legalFeeKobo: 0,
      instalmentsAllowed: null,
      instalmentCount: DEFAULT_INSTALMENT_COUNT,
    };
  }
  return null;
}

/** An amount in kobo as the text of an amount field; zero leaves it empty. */
function amountFieldText(amountKobo: number): string {
  return amountKobo > 0
    ? formatNairaInput(String(Math.round(amountKobo / KOBO_PER_NAIRA)))
    : "";
}

/** The term fields of the form, filled from a unit's defaults. */
export function termFieldsFromUnit(
  unitTerms: InviteUnitTerms,
): Pick<
  InviteTenantFormValues,
  | "rentAmount"
  | "frequency"
  | "depositAmount"
  | "serviceChargeAmount"
  | "agencyLegalFeeAmount"
> {
  return {
    rentAmount: amountFieldText(unitTerms.rentKobo),
    frequency: unitTerms.frequency,
    depositAmount: amountFieldText(unitTerms.depositKobo),
    serviceChargeAmount: amountFieldText(unitTerms.serviceChargeKobo),
    // One field in the design for the unit's two fees (PRD LND-OQ-18).
    agencyLegalFeeAmount: amountFieldText(
      unitTerms.agencyFeeKobo + unitTerms.legalFeeKobo,
    ),
  };
}

/** Instalments need a yearly rent and a unit that allows them. */
export function canPayInInstalments(
  unitTerms: InviteUnitTerms | null,
  frequency: InviteRentFrequency,
): boolean {
  return frequency === "YEARLY" && unitTerms?.instalmentsAllowed !== false;
}

/**
 * The instalment schedule: the unit's number of parts, equal amounts with
 * the remainder on the first, evenly spaced over the year from the first
 * payment (PRD LND-OQ-19). Empty until rent and first payment are filled.
 */
export function instalmentSchedule(
  rentKobo: number | null,
  firstPaymentDue: string,
  instalmentCount: number,
): Schema<"LandlordInstalment">[] {
  if (rentKobo === null || rentKobo <= 0 || firstPaymentDue === "") {
    return [];
  }
  const monthsBetweenParts = MONTHS_PER_YEAR / instalmentCount;
  return splitIntoInstalments(rentKobo, instalmentCount).map(
    (amountKobo, partPosition) => ({
      dueOn: addMonthsToDayKey(
        firstPaymentDue,
        partPosition * monthsBetweenParts,
      ),
      amountKobo,
    }),
  );
}

/** The amber banner under "Payment plan": "Two payments: ₦900,000 on 1 Feb and …". */
export function instalmentScheduleSentence(
  schedule: readonly Schema<"LandlordInstalment">[],
): string | null {
  const parts = schedule.map((instalment) =>
    copy.s119.instalmentPart(
      formatNaira(instalment.amountKobo),
      formatDayAndMonth(instalment.dueOn),
    ),
  );
  const lastPart = parts.at(-1);
  const firstPart = parts[0];
  if (lastPart === undefined || firstPart === undefined || parts.length < 2) {
    return null;
  }
  if (parts.length === 2) {
    return copy.s119.twoPayments(firstPart, lastPart);
  }
  return copy.s119.severalPayments(
    copy.s119.countWords[parts.length] ?? String(parts.length),
    parts.slice(0, -1).join(", "),
    lastPart,
  );
}

/**
 * The request of `POST /landlord/tenant-invites` from valid form values.
 * The combined agency / legal fee is split back as the unit has it when it
 * was not changed, otherwise it is sent as the agency fee.
 */
export function buildInviteRequest(
  formValues: InviteTenantFormValues,
  unitTerms: InviteUnitTerms | null,
  agreementFileId: string | undefined,
): InviteRequest | null {
  const phone = normalizeNigerianPhone(formValues.phone);
  const rentKobo = parseNairaInput(formValues.rentAmount);
  if (phone === null || rentKobo === null) {
    return null;
  }
  const combinedFeeKobo = parseNairaInput(formValues.agencyLegalFeeAmount) ?? 0;
  const isFeeUnchanged =
    unitTerms !== null &&
    combinedFeeKobo === unitTerms.agencyFeeKobo + unitTerms.legalFeeKobo;
  const email = formValues.email.trim();
  return {
    unitId: formValues.unitId,
    firstName: formValues.firstName.trim(),
    lastName: formValues.lastName.trim(),
    phone,
    ...(email === "" ? {} : { email }),
    startsOn: formValues.startsOn,
    endsOn: formValues.endsOn,
    rentKobo,
    frequency: formValues.frequency,
    paymentPlan: formValues.paymentPlan,
    instalments:
      formValues.paymentPlan === "INSTALMENTS"
        ? instalmentSchedule(
            rentKobo,
            formValues.firstPaymentDue,
            unitTerms?.instalmentCount ?? DEFAULT_INSTALMENT_COUNT,
          )
        : [],
    firstPaymentDue: formValues.firstPaymentDue,
    depositKobo: parseNairaInput(formValues.depositAmount) ?? 0,
    serviceChargeKobo: parseNairaInput(formValues.serviceChargeAmount) ?? 0,
    agencyFeeKobo: isFeeUnchanged ? unitTerms.agencyFeeKobo : combinedFeeKobo,
    legalFeeKobo: isFeeUnchanged ? unitTerms.legalFeeKobo : 0,
    ...(agreementFileId ? { agreementFileId } : {}),
    shareEstateRules: formValues.shareEstateRules,
    alreadyPaidCurrentPeriod: formValues.alreadyPaidCurrentPeriod,
  };
}

/** Request field → form field, for `VALIDATION_FAILED` answers. */
export const INVITE_REQUEST_FIELDS: Readonly<
  Record<string, keyof InviteTenantFormValues>
> = {
  unitId: "unitId",
  firstName: "firstName",
  lastName: "lastName",
  phone: "phone",
  email: "email",
  startsOn: "startsOn",
  endsOn: "endsOn",
  rentKobo: "rentAmount",
  frequency: "frequency",
  paymentPlan: "paymentPlan",
  instalments: "paymentPlan",
  firstPaymentDue: "firstPaymentDue",
  depositKobo: "depositAmount",
  serviceChargeKobo: "serviceChargeAmount",
  agencyFeeKobo: "agencyLegalFeeAmount",
  legalFeeKobo: "agencyLegalFeeAmount",
};
