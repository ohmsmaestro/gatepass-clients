/** 183 · Houses & units — add unit (WebAddUnit.dc.html): street, bedrooms, parking and band. */
import type { FormikProps } from "formik";
import type { ServiceChargeBand, Street } from "@/api/interfaces/settings";
import Input from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  BEDROOM_OPTIONS,
  NEW_STREET_OPTION,
  type UnitFormValues,
} from "@/schema/unit";
import { serviceChargeBandLabel } from "@/utils/functions/people";

type AttributeValues = Pick<
  UnitFormValues,
  "streetId" | "newStreetName" | "bedrooms" | "parkingSpaces" | "bandId"
>;

interface UnitAttributeFieldsProps<FormValues extends AttributeValues> {
  /** Prefix of the field ids, so two drawers never share one. */
  idPrefix: string;
  formik: FormikProps<FormValues>;
  streets: Street[] | null;
  serviceChargeBands: ServiceChargeBand[] | null;
  /** The field drawn beside "Street": the house number or the block. */
  children: React.ReactNode;
  /** Adding a unit may name a new street; editing one may not. */
  canAddStreet: boolean;
}

/**
 * The rows every unit form shares: [number | Street], [Bedrooms | Parking
 * spaces] and the service charge band.
 */
const UnitAttributeFields = <FormValues extends AttributeValues>({
  idPrefix,
  formik,
  streets,
  serviceChargeBands,
  children,
  canAddStreet,
}: UnitAttributeFieldsProps<FormValues>) => {
  const values: AttributeValues = formik.values;
  const touched = formik.touched as Partial<
    Record<keyof AttributeValues, boolean>
  >;
  const errors = formik.errors as Partial<
    Record<keyof AttributeValues, string>
  >;

  function errorOf(fieldName: keyof AttributeValues): string | undefined {
    return touched[fieldName] || formik.submitCount > 0
      ? errors[fieldName]
      : undefined;
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        {children}
        <Select
          id={`${idPrefix}-street`}
          label="Street"
          isRequired
          disabled={streets === null}
          {...formik.getFieldProps("streetId")}
          error={errorOf("streetId")}
        >
          <option value="">
            {streets === null ? "Loading streets…" : "Choose a street"}
          </option>
          {(streets ?? []).map((street) => (
            <option key={street.id} value={street.id}>
              {street.name}
            </option>
          ))}
          {canAddStreet ? (
            <option value={NEW_STREET_OPTION}>Add a street…</option>
          ) : null}
        </Select>
      </div>
      {values.streetId === NEW_STREET_OPTION ? (
        <Input
          id={`${idPrefix}-new-street`}
          type="text"
          label="New street name"
          dimension="md"
          isRequired
          autoComplete="off"
          {...formik.getFieldProps("newStreetName")}
          error={errorOf("newStreetName")}
        />
      ) : null}
      <div className="grid grid-cols-2 gap-4">
        <Select
          id={`${idPrefix}-bedrooms`}
          label="Bedrooms"
          isRequired
          {...formik.getFieldProps("bedrooms")}
          error={errorOf("bedrooms")}
        >
          <option value="">Choose</option>
          {BEDROOM_OPTIONS.map((bedroomCount) => (
            <option key={bedroomCount} value={String(bedroomCount)}>
              {bedroomCount}
            </option>
          ))}
        </Select>
        <Input
          id={`${idPrefix}-parking`}
          type="text"
          inputMode="numeric"
          label="Parking spaces"
          dimension="md"
          isOptional
          autoComplete="off"
          {...formik.getFieldProps("parkingSpaces")}
          error={errorOf("parkingSpaces")}
        />
      </div>
      <Select
        id={`${idPrefix}-band`}
        label="Service charge band"
        isRequired
        disabled={serviceChargeBands === null}
        {...formik.getFieldProps("bandId")}
        error={errorOf("bandId")}
      >
        <option value="">
          {serviceChargeBands === null ? "Loading bands…" : "Choose a band"}
        </option>
        {(serviceChargeBands ?? []).map((band) => (
          <option key={band.id} value={band.id}>
            {serviceChargeBandLabel(band)}
          </option>
        ))}
      </Select>
    </>
  );
};

export default UnitAttributeFields;
