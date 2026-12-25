import type { Schema } from "@gatepass/api-client";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";
import { DEFAULT_STATE } from "./nigeriaPlaces";

export type PropertyType = Schema<"LandlordProperty">["type"];
export type UnitNaming = Schema<"LandlordProperty">["unitNaming"];

const PROPERTY_TYPES = [
  "BLOCK_OF_FLATS",
  "DUPLEX",
  "TERRACE",
  "DETACHED",
  "SEMI_DETACHED",
  "SELF_CONTAIN",
] as const satisfies readonly PropertyType[];

/** The "Property type" chips of 113, in the design's order. */
export const PROPERTY_TYPE_OPTIONS: readonly {
  value: PropertyType;
  label: string;
}[] = PROPERTY_TYPES.map((propertyType) => ({
  value: propertyType,
  label: copy.labels.propertyType[propertyType],
}));

/** The "Name them" control of 113. */
export const UNIT_NAMING_OPTIONS: readonly {
  value: UnitNaming;
  label: string;
}[] = [
  { value: "FLAT_NUMBERS", label: copy.s113.namingFlatNumbers },
  { value: "LETTERS", label: copy.s113.namingLetters },
  { value: "CUSTOM", label: copy.s113.namingCustom },
];

/**
 * 113 · Add property. Files (proof of ownership, photos) are held by the
 * upload hooks, not by the form.
 */
export const propertyFormSchema = z.object({
  name: z.string().trim().min(1, copy.s113.nameRequired),
  type: z.enum(PROPERTY_TYPES),
  street: z.string().trim().min(1, copy.s113.streetRequired),
  areaLga: z.string().trim().min(1, copy.s113.areaRequired),
  state: z.string().min(1, copy.s113.stateRequired),
  unitCount: z.number().int().min(1),
  unitNaming: z.enum(["FLAT_NUMBERS", "LETTERS", "CUSTOM"]),
  managedForOwner: z.boolean(),
});

export type PropertyFormValues = z.infer<typeof propertyFormSchema>;

/** A new property before anything is typed. */
export const EMPTY_PROPERTY_FORM: PropertyFormValues = {
  name: "",
  type: "BLOCK_OF_FLATS",
  street: "",
  areaLga: "",
  state: DEFAULT_STATE,
  unitCount: 1,
  unitNaming: "FLAT_NUMBERS",
  managedForOwner: false,
};

/** The form filled from a saved property (edit mode). */
export function propertyFormFromProperty(
  property: Schema<"LandlordPropertyDetail">,
): PropertyFormValues {
  return {
    name: property.name,
    type: property.type,
    street: property.street,
    areaLga: property.areaLga,
    state: property.state,
    unitCount: Math.max(1, property.units.length),
    unitNaming: property.unitNaming,
    managedForOwner: property.managedForOwner,
  };
}

const LETTER_COUNT = 26;
const FIRST_LETTER_CODE = "A".charCodeAt(0);

/** A, B … Z, AA, AB … for the "A, B…" naming. */
function letterMark(unitPosition: number): string {
  let remaining = unitPosition;
  let mark = "";
  do {
    mark =
      String.fromCharCode(FIRST_LETTER_CODE + (remaining % LETTER_COUNT)) +
      mark;
    remaining = Math.floor(remaining / LETTER_COUNT) - 1;
  } while (remaining >= 0);
  return mark;
}

/**
 * The names the preview chips show: "Flat 1…", "Unit A…", and "Unit 1…"
 * for custom naming, as the design does.
 */
export function previewUnitNames(
  unitNaming: UnitNaming,
  unitCount: number,
): string[] {
  return Array.from({ length: unitCount }, (_, unitPosition) => {
    if (unitNaming === "FLAT_NUMBERS") {
      return copy.s113.flatName(unitPosition + 1);
    }
    if (unitNaming === "LETTERS") {
      return copy.s113.unitName(letterMark(unitPosition));
    }
    return copy.s113.unitName(unitPosition + 1);
  });
}

interface PropertyFiles {
  ownershipProofFileId: string | undefined;
  photoFileIds: string[];
}

/**
 * The create request. The design asks for a number of units and the
 * contract for unit ids, so the first `unitCount` unallocated units the
 * estate assigned are sent, in the order the platform lists them.
 */
export function createPropertyRequest(
  formValues: PropertyFormValues,
  unallocatedUnitIds: readonly string[],
  files: PropertyFiles,
): Schema<"LandlordCreatePropertyRequest"> {
  return {
    name: formValues.name.trim(),
    type: formValues.type,
    street: formValues.street.trim(),
    areaLga: formValues.areaLga.trim(),
    state: formValues.state,
    unitIds: unallocatedUnitIds.slice(0, formValues.unitCount),
    unitNaming: formValues.unitNaming,
    ownershipProofFileId: files.ownershipProofFileId,
    photoFileIds: files.photoFileIds,
    managedForOwner: formValues.managedForOwner,
  };
}

/**
 * The edit request: details, photos and the managed-for-owner flag. Units
 * and their naming are fixed; the proof is sent only when it was replaced.
 */
export function updatePropertyRequest(
  formValues: PropertyFormValues,
  files: PropertyFiles,
  savedProofFileId: string | undefined,
): Schema<"LandlordUpdatePropertyRequest"> {
  return {
    name: formValues.name.trim(),
    type: formValues.type,
    street: formValues.street.trim(),
    areaLga: formValues.areaLga.trim(),
    state: formValues.state,
    photoFileIds: files.photoFileIds,
    managedForOwner: formValues.managedForOwner,
    ...(files.ownershipProofFileId !== undefined &&
    files.ownershipProofFileId !== savedProofFileId
      ? { ownershipProofFileId: files.ownershipProofFileId }
      : {}),
  };
}

/** The request fields the form can show a platform field error on. */
export const PROPERTY_SERVER_FIELDS = [
  "name",
  "street",
  "areaLga",
  "state",
] as const satisfies readonly (keyof PropertyFormValues)[];
