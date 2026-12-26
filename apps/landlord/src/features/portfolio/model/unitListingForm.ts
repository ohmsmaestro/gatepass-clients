import type { Schema } from "@gatepass/api-client";
import {
  formatMeterNumberInput,
  formatNairaInput,
  parseNairaInput,
} from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

export type Furnishing = Schema<"LandlordUnitListing">["furnishing"];
export type RentFrequency = Schema<"LandlordRentFrequency">;
export type InstalmentCountText = "2" | "3" | "4";
export type OccupancyChoice = "VACANT" | "OCCUPIED";
export type DiscoCode = Schema<"LandlordDisco">;

/** Stepper limits of 116 (design script). */
export const ROOM_LIMITS = {
  bedrooms: { minimum: 0, maximum: 8 },
  bathrooms: { minimum: 1, maximum: 8 },
  toilets: { minimum: 1, maximum: 8 },
} as const;

export const FURNISHING_OPTIONS: readonly {
  value: Furnishing;
  label: string;
}[] = [
  { value: "UNFURNISHED", label: copy.labels.furnishing.UNFURNISHED },
  { value: "SEMI_FURNISHED", label: copy.labels.furnishing.SEMI_FURNISHED },
  { value: "FURNISHED", label: copy.labels.furnishing.FURNISHED },
];

export const RENT_FREQUENCY_OPTIONS: readonly {
  value: RentFrequency;
  label: string;
}[] = [
  { value: "YEARLY", label: copy.labels.rentFrequency.YEARLY },
  { value: "QUARTERLY", label: copy.labels.rentFrequency.QUARTERLY },
  { value: "MONTHLY", label: copy.labels.rentFrequency.MONTHLY },
];

export const INSTALMENT_COUNT_OPTIONS: readonly {
  value: InstalmentCountText;
  label: string;
}[] = [
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
];

export const OCCUPANCY_OPTIONS: readonly {
  value: OccupancyChoice;
  label: string;
}[] = [
  { value: "VACANT", label: copy.s116.vacant },
  { value: "OCCUPIED", label: copy.s116.occupied },
];

export const UNIT_TYPE_OPTIONS: readonly { value: string; label: string }[] =
  copy.s116.unitTypes.map((unitType) => ({ value: unitType, label: unitType }));

export const DISCO_OPTIONS: readonly { value: DiscoCode; label: string }[] = (
  Object.keys(copy.s116.discos) as DiscoCode[]
).map((discoCode) => ({
  value: discoCode,
  label: copy.s116.discos[discoCode],
}));

/** The name of an electricity distribution company. */
export function discoLabel(discoCode: DiscoCode): string {
  return copy.s116.discos[discoCode];
}

const DISCO_CODES = Object.keys(copy.s116.discos) as [
  DiscoCode,
  ...DiscoCode[],
];

const METER_DIGITS = /^\d{11,13}$/;

function digitsOf(enteredText: string): string {
  return enteredText.replace(/\D/g, "");
}

/** An optional naira amount as typed: empty, or a whole amount of kobo. */
const optionalAmount = z
  .string()
  .refine(
    (enteredText) =>
      enteredText.trim().length === 0 || parseNairaInput(enteredText) !== null,
    copy.s116.amountInvalid,
  );

/**
 * 116 · Add unit. Amounts are the text as typed (with thousands
 * separators); kobo are parsed from them for the request. Bedrooms start
 * at the landlord's own number when the listing has one, otherwise at the
 * estate's record of the unit.
 */
export const unitListingFormSchema = z.object({
  displayName: z.string().trim().min(1, copy.s116.nameRequired),
  unitType: z.string().min(1, copy.s116.typeRequired),
  bedrooms: z
    .number()
    .int()
    .min(ROOM_LIMITS.bedrooms.minimum)
    .max(ROOM_LIMITS.bedrooms.maximum),
  bathrooms: z.number().int().min(ROOM_LIMITS.bathrooms.minimum),
  toilets: z.number().int().min(ROOM_LIMITS.toilets.minimum),
  furnishing: z.enum(["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"]),
  rent: z.string().refine((enteredText) => {
    const rentKobo = parseNairaInput(enteredText);
    return rentKobo !== null && rentKobo > 0;
  }, copy.s116.rentRequired),
  rentFrequency: z.enum(["YEARLY", "QUARTERLY", "MONTHLY"]),
  serviceCharge: optionalAmount,
  deposit: optionalAmount,
  agencyFee: optionalAmount,
  legalFee: optionalAmount,
  instalmentsAllowed: z.boolean(),
  instalmentCount: z.enum(["2", "3", "4"]),
  electricityMeter: z
    .string()
    .refine(
      (enteredText) =>
        digitsOf(enteredText).length === 0 ||
        METER_DIGITS.test(digitsOf(enteredText)),
      copy.s116.meterInvalid,
    ),
  /** `null` while no company is chosen. */
  disco: z.enum(DISCO_CODES).nullable(),
  waterMeter: z.string(),
  occupancy: z.enum(["VACANT", "OCCUPIED"]),
});

export type UnitListingFormValues = z.infer<typeof unitListingFormSchema>;

function amountText(amountKobo: number | undefined): string {
  return amountKobo === undefined || amountKobo === 0
    ? ""
    : formatNairaInput(String(Math.round(amountKobo / 100)));
}

/**
 * The form for a unit: its saved listing when it has one, otherwise the
 * design's defaults with the name the property gave it (the estate's label
 * when it is in no property yet). `customName` is the name typed for the
 * unit on 113 with "Custom" naming, not saved until this form is.
 */
export function unitListingFormFromUnit(
  unit: Schema<"LandlordUnitDetail">,
  customName?: string,
): UnitListingFormValues {
  const { listing } = unit;
  return {
    displayName:
      listing?.displayName ?? customName ?? unit.displayName ?? unit.label,
    unitType: listing?.unitType ?? "",
    bedrooms: Math.min(
      ROOM_LIMITS.bedrooms.maximum,
      listing?.bedrooms ?? unit.bedrooms,
    ),
    bathrooms: listing?.bathrooms ?? 2,
    toilets: listing?.toilets ?? 3,
    furnishing: listing?.furnishing ?? "UNFURNISHED",
    rent: amountText(listing?.rentKobo),
    rentFrequency: listing?.rentFrequency ?? "YEARLY",
    // Where the estate's band sets the service charge, the locked field
    // shows the band's amount.
    serviceCharge: amountText(
      unit.serviceChargeLocked === true
        ? (unit.estateServiceChargeKobo ?? listing?.serviceChargeKobo)
        : listing?.serviceChargeKobo,
    ),
    deposit: amountText(listing?.depositKobo),
    agencyFee: amountText(listing?.agencyFeeKobo),
    legalFee: amountText(listing?.legalFeeKobo),
    instalmentsAllowed: listing?.instalmentsAllowed ?? true,
    instalmentCount: String(
      listing?.instalmentCount ?? 2,
    ) as InstalmentCountText,
    electricityMeter: formatMeterNumberInput(listing?.electricityMeterNo ?? ""),
    disco: listing?.disco ?? null,
    waterMeter: listing?.waterMeterNo ?? "",
    occupancy: unit.occupancy === "OCCUPIED" ? "OCCUPIED" : "VACANT",
  };
}

function optionalKobo(enteredText: string): number {
  return parseNairaInput(enteredText) ?? 0;
}

function optionalText(enteredText: string): string | null {
  const trimmedText = enteredText.trim();
  return trimmedText.length === 0 ? null : trimmedText;
}

/**
 * The listing request. Occupancy is not sent: the contract has no field
 * for it (gap G-15), it only changes what 117 offers next.
 */
export function unitListingRequest(
  formValues: UnitListingFormValues,
  photoFileIds: string[],
): Schema<"LandlordUnitListingRequest"> {
  const electricityDigits = digitsOf(formValues.electricityMeter);
  return {
    displayName: formValues.displayName.trim(),
    unitType: formValues.unitType,
    bedrooms: formValues.bedrooms,
    bathrooms: formValues.bathrooms,
    toilets: formValues.toilets,
    furnishing: formValues.furnishing,
    rentKobo: parseNairaInput(formValues.rent) ?? 0,
    rentFrequency: formValues.rentFrequency,
    serviceChargeKobo: optionalKobo(formValues.serviceCharge),
    depositKobo: optionalKobo(formValues.deposit),
    agencyFeeKobo: optionalKobo(formValues.agencyFee),
    legalFeeKobo: optionalKobo(formValues.legalFee),
    instalmentsAllowed: formValues.instalmentsAllowed,
    instalmentCount: Number(formValues.instalmentCount) as 2 | 3 | 4,
    electricityMeterNo:
      electricityDigits.length === 0 ? null : electricityDigits,
    disco: formValues.disco,
    waterMeterNo: optionalText(formValues.waterMeter),
    photoFileIds,
  };
}

/** Request field → form field, for platform field errors. */
export const UNIT_LISTING_SERVER_FIELDS: Readonly<
  Record<string, keyof UnitListingFormValues>
> = {
  displayName: "displayName",
  unitType: "unitType",
  bedrooms: "bedrooms",
  disco: "disco",
  rentKobo: "rent",
  serviceChargeKobo: "serviceCharge",
  depositKobo: "deposit",
  agencyFeeKobo: "agencyFee",
  legalFeeKobo: "legalFee",
  electricityMeterNo: "electricityMeter",
  waterMeterNo: "waterMeter",
};
