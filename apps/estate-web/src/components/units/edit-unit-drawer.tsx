/** not designed: "Edit unit", opened from 182 · House 12 — unit detail (WebUnitDetail.dc.html) */
import { useFormik } from "formik";
import { useEffect } from "react";
import type { Unit, UnitDetail } from "@/api/interfaces/units";
import { updateUnitApi } from "@/api/units";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/ui/input";
import EstateContext from "@/context/estate-context";
import { type UnitFormValues, editUnitSchema } from "@/schema/unit";
import { fieldErrorsOf, readErrorTextList } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  STALE_VERSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import UnitAttributeFields from "./unit-attribute-fields";

const FORM_ID = "edit-unit-form";

type EditUnitValues = Pick<
  UnitFormValues,
  | "houseNumber"
  | "streetId"
  | "newStreetName"
  | "bedrooms"
  | "parkingSpaces"
  | "bandId"
>;

function initialValuesOf(unit: Unit): EditUnitValues {
  return {
    // One field holds the number of either kind: house or flat.
    houseNumber:
      (unit.kind === "HOUSE" ? unit.houseNumber : unit.flatNumber) ?? "",
    streetId: unit.streetId,
    newStreetName: "",
    bedrooms: String(unit.bedrooms),
    parkingSpaces:
      unit.parkingSpaces === null || unit.parkingSpaces === undefined
        ? ""
        : String(unit.parkingSpaces),
    bandId: unit.bandId,
  };
}

interface EditUnitDrawerProps {
  isOpen: boolean;
  unit: Unit;
  onClose: () => void;
  /** The unit was saved; the page shows the answer. */
  onSaved: (unitDetail: UnitDetail) => void;
  /** Someone else changed the unit: the page reads it again, the form reloads. */
  onStale: () => void;
}

/**
 * `/units/:unitId?drawer=edit`: the number, street, bedrooms, parking and
 * service charge band of one unit, saved with `If-Match`. The kind, the
 * block and the people of the unit are not edited here, and the number is
 * read-only once a landlord is linked.
 */
const EditUnitDrawer = ({
  isOpen,
  unit,
  onClose,
  onSaved,
  onStale,
}: EditUnitDrawerProps) => {
  const { streets, serviceChargeBands } = EstateContext.useContainer();
  const updateUnitRequest = useRequest(updateUnitApi);
  const isHouse = unit.kind === "HOUSE";
  // The landlord's listing and the tenant's passes carry the label: once
  // a landlord is linked the number is read-only (EST-084).
  const isNumberLocked = Boolean(unit.landlordProfileId);

  const ensureStreets = streets.ensure;
  const ensureBands = serviceChargeBands.ensure;
  useEffect(() => {
    if (isOpen) {
      ensureStreets();
      ensureBands();
    }
  }, [isOpen, ensureStreets, ensureBands]);

  const formik = useFormik<EditUnitValues>({
    initialValues: initialValuesOf(unit),
    enableReinitialize: true,
    validationSchema: editUnitSchema,
    async onSubmit(values, formikHelpers) {
      const unitNumber = values.houseNumber.trim().replace(/^house\s+/i, "");
      const [unitDetail, error] = await updateUnitRequest.makeRequest({
        unitId: unit.id,
        version: unit.version,
        ...(isNumberLocked
          ? {}
          : isHouse
            ? { houseNumber: unitNumber }
            : { flatNumber: unitNumber }),
        streetId: values.streetId,
        bedrooms: Number(values.bedrooms),
        parkingSpaces:
          values.parkingSpaces.trim() === ""
            ? null
            : Number(values.parkingSpaces),
        bandId: values.bandId,
      });

      if (error) {
        if (error.code === "UNIT_LABEL_TAKEN") {
          const takenLabel = readErrorTextList(error, "labels")[0];
          formikHelpers.setFieldError(
            "houseNumber",
            takenLabel
              ? `A unit called ${takenLabel} already exists.`
              : "A unit with this name already exists.",
          );
          return;
        }
        if (isStaleVersionError(error)) {
          NotifyWarning(STALE_VERSION_MESSAGE);
          onStale();
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(fieldErrorsOf(error));
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }

      NotifySuccess(`${unitDetail.unit.label} saved`);
      onSaved(unitDetail);
    },
  });

  useUnsavedChanges(isOpen && formik.dirty);

  function closeDrawer() {
    formik.resetForm();
    onClose();
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={closeDrawer}
      title={`Edit ${unit.label}`}
      description="The landlord, tenant and household come from their apps and aren’t edited here"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeDrawer}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={updateUnitRequest.isLoading}
            disabled={!formik.dirty}
          >
            Save unit
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <UnitAttributeFields
          idPrefix="edit-unit"
          formik={formik}
          streets={streets.value}
          serviceChargeBands={serviceChargeBands.value}
          canAddStreet={false}
        >
          <Input
            id="edit-unit-number"
            type="text"
            label={isHouse ? "House number" : "Flat number"}
            dimension="md"
            isRequired={!isNumberLocked}
            readOnly={isNumberLocked}
            aria-readonly={isNumberLocked}
            autoComplete="off"
            helperText={
              isNumberLocked
                ? // Proposed copy
                  "Can’t be changed once a landlord is linked"
                : undefined
            }
            className={
              isNumberLocked
                ? "[&_input]:cursor-not-allowed [&_input]:bg-paper [&_input]:text-content-muted"
                : undefined
            }
            {...formik.getFieldProps("houseNumber")}
            error={
              formik.touched.houseNumber || formik.submitCount > 0
                ? formik.errors.houseNumber
                : undefined
            }
          />
        </UnitAttributeFields>
      </form>
    </Drawer>
  );
};

export default EditUnitDrawer;
