import * as yup from "yup";
import type { UnitKind } from "@/api/interfaces/units";

/** The "Add a street…" and "Add a block…" options of the selects. */
export const NEW_STREET_OPTION = "NEW_STREET";
export const NEW_BLOCK_OPTION = "NEW_BLOCK";

export const MAXIMUM_FLATS_PER_BLOCK = 50;
export const MAXIMUM_BEDROOMS = 10;
export const MAXIMUM_PARKING_SPACES = 20;

/** Bedrooms 1–10, as the "Bedrooms" select offers them. */
export const BEDROOM_OPTIONS = Array.from(
  { length: MAXIMUM_BEDROOMS },
  (_, optionIndex) => optionIndex + 1,
);

/** "Type" cards of 183 · Houses & units — add unit, in the design's order. */
export const UNIT_KIND_OPTIONS: {
  value: UnitKind;
  title: string;
  description: string;
}[] = [
  { value: "HOUSE", title: "House", description: "One unit" },
  {
    value: "FLAT",
    title: "Block of flats",
    description: "Add several at once",
  },
];

export interface UnitFormValues {
  kind: UnitKind;
  houseNumber: string;
  block: string;
  newBlockName: string;
  flatCount: string;
  streetId: string;
  newStreetName: string;
  bedrooms: string;
  parkingSpaces: string;
  bandId: string;
}

const wholeNumberText = (message: string) =>
  yup.string().trim().matches(/^\d+$/, { message, excludeEmptyString: true });

const streetRules = {
  streetId: yup.string().required("Choose the street"),
  newStreetName: yup
    .string()
    .trim()
    .when("streetId", {
      is: NEW_STREET_OPTION,
      then: (nameRule) =>
        nameRule
          .required("Enter the street name")
          .min(2, "The street name needs at least 2 characters")
          .max(60, "Keep the street name to 60 characters"),
    }),
};

const sharedRules = {
  ...streetRules,
  bedrooms: yup
    .string()
    .required("Choose the number of bedrooms")
    .test(
      "bedroom-range",
      `Bedrooms must be between 1 and ${MAXIMUM_BEDROOMS}`,
      (bedrooms) => {
        const bedroomCount = Number(bedrooms);
        return (
          Number.isInteger(bedroomCount) &&
          bedroomCount >= 1 &&
          bedroomCount <= MAXIMUM_BEDROOMS
        );
      },
    ),
  parkingSpaces: wholeNumberText("Enter parking spaces as a number").test(
    "parking-range",
    `Parking spaces can be 0 to ${MAXIMUM_PARKING_SPACES}`,
    (parkingSpaces) =>
      !parkingSpaces || Number(parkingSpaces) <= MAXIMUM_PARKING_SPACES,
  ),
  bandId: yup.string().required("Choose the service charge band"),
};

const houseNumberRule = yup
  .string()
  .trim()
  .required("Enter the house number")
  .max(20, "Keep the house number to 20 characters");

/**
 * 183 · Houses & units — add unit: one house, or a block of flats
 * (not designed; rules from the estate PRD 6.8).
 */
export const addUnitSchema = yup.object({
  kind: yup.string().oneOf(["HOUSE", "FLAT"]).required(),
  houseNumber: yup.string().when("kind", {
    is: "HOUSE",
    then: () => houseNumberRule,
  }),
  block: yup.string().when("kind", {
    is: "FLAT",
    then: (blockRule) => blockRule.required("Choose the block"),
  }),
  newBlockName: yup
    .string()
    .trim()
    .when(["kind", "block"], {
      is: (kind: string, block: string) =>
        kind === "FLAT" && block === NEW_BLOCK_OPTION,
      then: (nameRule) =>
        nameRule
          .required("Enter the block’s name")
          .max(40, "Keep the block’s name to 40 characters"),
    }),
  flatCount: yup.string().when("kind", {
    is: "FLAT",
    then: () =>
      wholeNumberText("Enter the number of flats")
        .required("Enter the number of flats")
        .test(
          "flat-range",
          `A block can have 1 to ${MAXIMUM_FLATS_PER_BLOCK} flats`,
          (flatCount) =>
            Number(flatCount) >= 1 &&
            Number(flatCount) <= MAXIMUM_FLATS_PER_BLOCK,
        ),
  }),
  ...sharedRules,
});

/**
 * not designed: "Edit unit" (estate PRD 6.8). The number is the house
 * number of a house or the flat number of a flat; the block is not edited.
 */
export const editUnitSchema = yup.object({
  houseNumber: houseNumberRule,
  ...sharedRules,
});
