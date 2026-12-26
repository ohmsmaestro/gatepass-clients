/** 183 · Houses & units — add unit (WebAddUnit.dc.html) */
import { plural } from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import type { Unit } from "@/api/interfaces/units";
import { assignLandlordUnitsApi, getJoinedLandlordsApi } from "@/api/landlords";
import { createUnitsApi } from "@/api/units";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import Input from "@/components/ui/input";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { Select } from "@/components/ui/select";
import EstateContext from "@/context/estate-context";
import {
  NEW_BLOCK_OPTION,
  NEW_STREET_OPTION,
  UNIT_KIND_OPTIONS,
  type UnitFormValues,
  addUnitSchema,
} from "@/schema/unit";
import { fieldErrorsOf, readErrorTextList } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { joinWithAnd } from "@/utils/functions/people";
import UnitAttributeFields from "./unit-attribute-fields";
import { track } from "@/utils/functions/track";

const FORM_ID = "add-unit-form";

const INITIAL_VALUES: UnitFormValues = {
  kind: "HOUSE",
  houseNumber: "",
  block: "",
  newBlockName: "",
  flatCount: "",
  streetId: "",
  newStreetName: "",
  bedrooms: "",
  parkingSpaces: "",
  bandId: "",
};

/** "House 40" and "40" are the same house number. */
function houseNumberOf(enteredNumber: string): string {
  return enteredNumber.trim().replace(/^house\s+/i, "");
}

interface AddUnitDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  /** The units were created; `shouldInviteLandlord` for "Save and invite landlord". */
  onSaved: (createdUnits: Unit[], shouldInviteLandlord: boolean) => void;
}

/**
 * `/units?drawer=add`: one house, or a block of flats (one unit per flat;
 * that variant is not designed and has no landlord field). For a house, a
 * landlord who has already joined can be chosen and gets the new unit at
 * once; anyone else is invited after saving. Tenants are always invited by the landlord, so there is no
 * tenant field.
 */
const AddUnitDrawer = ({ isOpen, onClose, onSaved }: AddUnitDrawerProps) => {
  const { streets, blocks, serviceChargeBands } = EstateContext.useContainer();
  const createUnitsRequest = useRequest(createUnitsApi);
  const assignUnitsRequest = useRequest(assignLandlordUnitsApi);
  const joinedLandlordsRequest = useFetcher(
    getJoinedLandlordsApi,
    { isPickerOpen: isOpen },
    ["isPickerOpen"],
  );
  const joinedLandlords = joinedLandlordsRequest.response?.items ?? [];
  /** A landlord who has already joined; empty for "Invite after saving". */
  const [landlordId, setLandlordId] = useState("");
  /** Which footer button submitted the form. */
  const shouldInviteLandlord = useRef(false);

  const ensureStreets = streets.ensure;
  const ensureBlocks = blocks.ensure;
  const ensureBands = serviceChargeBands.ensure;
  useEffect(() => {
    if (isOpen) {
      ensureStreets();
      ensureBlocks();
      ensureBands();
    }
  }, [isOpen, ensureStreets, ensureBlocks, ensureBands]);

  const formik = useFormik<UnitFormValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: addUnitSchema,
    async onSubmit(values, formikHelpers) {
      const isHouse = values.kind === "HOUSE";
      const blockName =
        values.block === NEW_BLOCK_OPTION
          ? values.newBlockName.trim()
          : values.block;
      const [createdUnits, error] = await createUnitsRequest.makeRequest({
        kind: values.kind,
        ...(isHouse
          ? { houseNumber: houseNumberOf(values.houseNumber) }
          : {
              block: blockName,
              flatNumbers: Array.from(
                { length: Number(values.flatCount) },
                (_, flatPosition) => String(flatPosition + 1),
              ),
            }),
        ...(values.streetId === NEW_STREET_OPTION
          ? { streetName: values.newStreetName.trim() }
          : { streetId: values.streetId }),
        bedrooms: Number(values.bedrooms),
        parkingSpaces:
          values.parkingSpaces.trim() === ""
            ? null
            : Number(values.parkingSpaces),
        bandId: values.bandId,
      });

      if (error) {
        if (error.code === "UNIT_LABEL_TAKEN") {
          const takenLabels = readErrorTextList(error, "labels");
          const takenMessage =
            takenLabels.length === 0
              ? "A unit with this name already exists."
              : takenLabels.length === 1
                ? `A unit called ${takenLabels[0] ?? ""} already exists.`
                : `${joinWithAnd(takenLabels)} already exist.`;
          formikHelpers.setFieldError(
            isHouse ? "houseNumber" : "flatCount",
            takenMessage,
          );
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

      track("unit_added", { kind: values.kind });
      const firstUnit = createdUnits[0];
      const addedText =
        createdUnits.length === 1 && firstUnit
          ? `${firstUnit.label} added`
          : `${plural(createdUnits.length, "flat")} added`;
      const chosenLandlord = joinedLandlords.find(
        (joinedLandlord) => joinedLandlord.id === landlordId,
      );
      if (chosenLandlord) {
        // Two steps: the units exist even when the second one fails.
        const [, assignError] = await assignUnitsRequest.makeRequest({
          landlordId: chosenLandlord.id,
          unitIds: createdUnits.map((createdUnit) => createdUnit.id),
        });
        if (assignError) {
          NotifyError(
            `${addedText}, but we couldn’t assign ${createdUnits.length === 1 ? "it" : "them"} to ${chosenLandlord.name}. Add ${createdUnits.length === 1 ? "it" : "them"} from the landlord’s page.`,
          );
        } else {
          NotifySuccess(`${addedText} and assigned to ${chosenLandlord.name}`);
        }
      } else {
        NotifySuccess(addedText);
      }
      // A new street or block now exists: the selects read them again.
      if (values.streetId === NEW_STREET_OPTION) {
        void streets.refresh();
      }
      if (values.block === NEW_BLOCK_OPTION) {
        void blocks.refresh();
      }
      formikHelpers.resetForm();
      setLandlordId("");
      onSaved(createdUnits, shouldInviteLandlord.current && !chosenLandlord);
    },
  });

  useUnsavedChanges(isOpen && formik.dirty);

  function closeDrawer() {
    formik.resetForm();
    setLandlordId("");
    onClose();
  }

  function submitWith(inviteLandlord: boolean) {
    shouldInviteLandlord.current = inviteLandlord;
  }

  function errorOf(fieldName: keyof UnitFormValues): string | undefined {
    return formik.touched[fieldName] || formik.submitCount > 0
      ? formik.errors[fieldName]
      : undefined;
  }

  const isHouse = formik.values.kind === "HOUSE";
  // "Save 12 flats": the number typed in "Flats", once it is a whole number.
  const enteredFlatCount = Number(formik.values.flatCount);
  const saveFlatsLabel =
    Number.isInteger(enteredFlatCount) && enteredFlatCount > 0
      ? `Save ${plural(enteredFlatCount, "flat")}`
      : "Save flats";
  const isSaving = createUnitsRequest.isLoading || assignUnitsRequest.isLoading;

  return (
    <Drawer
      isOpen={isOpen}
      onClose={closeDrawer}
      title="Add a unit"
      description="Units are billed for service charge from the day they’re added"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeDrawer}>
            Cancel
          </Button>
          {/* A block's landlords are invited afterwards (PRD 6.8). */}
          {isHouse && landlordId === "" ? (
            <Button
              type="submit"
              form={FORM_ID}
              variant="outline"
              dimension="md"
              disabled={isSaving}
              onClick={() => submitWith(true)}
            >
              Save and invite landlord
            </Button>
          ) : null}
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={isSaving}
            onClick={() => submitWith(false)}
          >
            {isHouse ? "Save unit" : saveFlatsLabel}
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
        <RadioCardGroup
          label="Type"
          isRequired
          variant="row"
          value={formik.values.kind}
          onChange={(kind) => {
            void formik.setFieldValue("kind", kind);
            // A block has no landlord field: nothing chosen for a house
            // may ride along with the flats.
            setLandlordId("");
          }}
          options={UNIT_KIND_OPTIONS}
        />
        <UnitAttributeFields
          idPrefix="add-unit"
          formik={formik}
          streets={streets.value}
          serviceChargeBands={serviceChargeBands.value}
          canAddStreet
        >
          {isHouse ? (
            <Input
              id="add-unit-house-number"
              type="text"
              label="House number"
              dimension="md"
              isRequired
              autoComplete="off"
              placeholder="House 40"
              {...formik.getFieldProps("houseNumber")}
              error={errorOf("houseNumber")}
            />
          ) : (
            <Select
              id="add-unit-block"
              label="Block"
              isRequired
              disabled={blocks.value === null}
              {...formik.getFieldProps("block")}
              error={errorOf("block")}
            >
              <option value="">
                {blocks.value === null ? "Loading blocks…" : "Choose a block"}
              </option>
              {(blocks.value ?? []).map((block) => (
                <option key={block.id} value={block.name}>
                  {block.name}
                </option>
              ))}
              <option value={NEW_BLOCK_OPTION}>Add a block…</option>
            </Select>
          )}
        </UnitAttributeFields>
        {isHouse ? null : (
          <div className="grid grid-cols-2 gap-4">
            {formik.values.block === NEW_BLOCK_OPTION ? (
              <Input
                id="add-unit-new-block"
                type="text"
                label="New block name"
                dimension="md"
                isRequired
                autoComplete="off"
                placeholder="Block D"
                {...formik.getFieldProps("newBlockName")}
                error={errorOf("newBlockName")}
              />
            ) : null}
            <Input
              id="add-unit-flat-count"
              type="text"
              inputMode="numeric"
              label="Flats"
              dimension="md"
              isRequired
              autoComplete="off"
              helperText="Flats are numbered from 1"
              {...formik.getFieldProps("flatCount")}
              error={errorOf("flatCount")}
            />
          </div>
        )}
        {isHouse ? (
          <Select
            id="add-unit-landlord"
            label="Landlord"
            isOptional
            helperText="Choose a landlord who has already joined, or invite one now or later. Tenants are always invited by the landlord."
            value={landlordId}
            onChange={(event) => setLandlordId(event.target.value)}
          >
            <option value="">Invite after saving</option>
            {joinedLandlords.map((joinedLandlord) => (
              <option key={joinedLandlord.id} value={joinedLandlord.id}>
                {joinedLandlord.name}
              </option>
            ))}
          </Select>
        ) : null}
      </form>
    </Drawer>
  );
};

export default AddUnitDrawer;
