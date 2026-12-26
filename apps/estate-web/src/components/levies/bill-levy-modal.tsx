/** 194 · Levies & payments — bill a levy (WebBillLevy.dc.html) */
import { formatNairaInput, plural, todayDayKey } from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import type { ApiError } from "@/api/client/request";
import type {
  LevyCreateResponse,
  LevyPreviewResponse,
  LevyScope,
} from "@/api/interfaces/levies";
import { createLevyApi, previewLevyApi } from "@/api/levies";
import { useRequest } from "@/components/hooks/use-request";
import { useUnsavedChanges } from "@/components/hooks/use-unsaved-changes";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { KeyValueList } from "@/components/ui/key-value-list";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { TextLink } from "@/components/ui/text-link";
import {
  type BillLevyValues,
  LEVY_NAME_MAXIMUM_LENGTH,
  MINIMUM_AMOUNT_KOBO,
  billLevySchema,
  levyAmountKoboOf,
} from "@/schema/levy";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatAmount } from "@/utils/functions/format";
import LevyScopePicker from "./levy-scope-picker";
import { track } from "@/utils/functions/track";

const FORM_ID = "bill-levy-form";
const PREVIEW_DEBOUNCE_MILLISECONDS = 400;
const ESTATE_SETTINGS_PATH = "/settings/estate";

const INITIAL_VALUES: BillLevyValues = {
  name: "",
  amount: "",
  dueOn: "",
  scope: "ALL_UNITS",
  streetIds: [],
  blockIds: [],
  tags: [],
};

function isAccountRequiredError(error: ApiError | null): boolean {
  return error?.code === "SETTLEMENT_ACCOUNT_REQUIRED";
}

interface BillLevyModalProps {
  isOpen: boolean;
  /** Units of the estate, for "Every unit · 86"; unknown while loading. */
  estateUnitCount: number | undefined;
  /** The estate's unit tags with how many units carry each. */
  unitTags: { tag: string; count: number }[];
  onClose: () => void;
  onBilled: (billedLevy: LevyCreateResponse) => void;
}

/**
 * `/levies?modal=bill`: a name, a flat amount per unit, a due date and
 * who pays ("Choose units" by street, block or, when the estate has
 * them, unit tag). The payer is never chosen: an occupied unit's tenant pays, a
 * vacant unit goes to its landlord. The summary is the platform's preview
 * of the amount and scope, asked for 400 ms after either changes. Billing
 * is immediate; the request carries an `Idempotency-Key`, so a repeated
 * click or retry bills once.
 */
const BillLevyModal = ({
  isOpen,
  estateUnitCount,
  unitTags,
  onClose,
  onBilled,
}: BillLevyModalProps) => {
  const createRequest = useRequest(createLevyApi);
  const idempotencyKey = useRef(crypto.randomUUID());
  const [levyPreview, setLevyPreview] = useState<LevyPreviewResponse | null>(
    null,
  );
  const [previewError, setPreviewError] = useState<ApiError | null>(null);
  const [isAccountMissing, setIsAccountMissing] = useState(false);

  const formik = useFormik<BillLevyValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: billLevySchema,
    async onSubmit(values, formikHelpers) {
      const amountPerUnitKobo = levyAmountKoboOf(values.amount);
      if (amountPerUnitKobo === null) {
        return;
      }
      const [billedLevy, error] = await createRequest.makeRequest({
        idempotencyKey: idempotencyKey.current,
        name: values.name.trim(),
        amountPerUnitKobo,
        dueOn: values.dueOn,
        scope: values.scope,
        scopeFilter:
          values.scope === "CHOSEN_UNITS"
            ? {
                streetIds: values.streetIds,
                blockIds: values.blockIds,
                ...(values.tags.length > 0 ? { tags: values.tags } : {}),
              }
            : null,
      });

      if (error) {
        // An answered request used its key up; a corrected form is a new one.
        if (error.status) {
          idempotencyKey.current = crypto.randomUUID();
        }
        if (error.code === "LEVY_DUE_DATE_PAST") {
          formikHelpers.setFieldError(
            "dueOn",
            "The due date must be today or later",
          );
          return;
        }
        if (error.code === "LEVY_NO_UNITS") {
          formikHelpers.setFieldError(
            "blockIds",
            "These streets and blocks have no units to bill",
          );
          return;
        }
        if (isAccountRequiredError(error)) {
          setIsAccountMissing(true);
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(
            fieldErrorsOf(error, { amountPerUnitKobo: "amount" }),
          );
          return;
        }
        NotifyError(
          isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
        );
        return;
      }

      track("levy_billed", {
        scope: values.scope,
        units: billedLevy.unitsBilled,
      });
      idempotencyKey.current = crypto.randomUUID();
      formikHelpers.resetForm();
      setLevyPreview(null);
      onBilled(billedLevy);
    },
  });

  useUnsavedChanges(isOpen && formik.dirty);

  /* The summary: asked for again 400 ms after the amount or scope changes. */
  const { amount, scope, streetIds, blockIds, tags, dueOn } = formik.values;
  const amountPerUnitKobo = levyAmountKoboOf(amount) ?? 0;
  const streetKey = streetIds.join(",");
  const blockKey = blockIds.join(",");
  const tagKey = JSON.stringify(tags);
  // The reminder days are worked out from the due date once it is whole.
  const previewDueOn = /^\d{4}-\d{2}-\d{2}$/.test(dueOn) ? dueOn : "";
  const latestPreviewNumber = useRef(0);
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    latestPreviewNumber.current += 1;
    const previewNumber = latestPreviewNumber.current;
    // "Choose units" with nothing chosen yet has no units to preview; the
    // platform refuses an empty filter.
    if (
      scope === "CHOSEN_UNITS" &&
      !streetKey &&
      !blockKey &&
      tagKey === "[]"
    ) {
      setLevyPreview(null);
      setPreviewError(null);
      return undefined;
    }
    const previewTimer = window.setTimeout(() => {
      void previewLevyApi({
        // The platform refuses an amount of zero. Until a valid amount is
        // typed the preview is asked for the units alone, with the
        // smallest amount a levy may have; its total is not shown.
        amountPerUnitKobo: amountPerUnitKobo || MINIMUM_AMOUNT_KOBO,
        scope,
        scopeFilter:
          scope === "CHOSEN_UNITS"
            ? {
                streetIds: streetKey ? streetKey.split(",") : [],
                blockIds: blockKey ? blockKey.split(",") : [],
                ...(tagKey !== "[]"
                  ? { tags: JSON.parse(tagKey) as string[] }
                  : {}),
              }
            : null,
        ...(previewDueOn ? { dueOn: previewDueOn } : {}),
      }).then(([previewResponse, error]) => {
        // An answer to an earlier amount or scope is dropped.
        if (previewNumber !== latestPreviewNumber.current) {
          return;
        }
        setLevyPreview(previewResponse);
        setPreviewError(error);
        if (isAccountRequiredError(error)) {
          setIsAccountMissing(true);
        }
      });
    }, PREVIEW_DEBOUNCE_MILLISECONDS);
    return () => window.clearTimeout(previewTimer);
  }, [
    isOpen,
    amountPerUnitKobo,
    scope,
    streetKey,
    blockKey,
    tagKey,
    previewDueOn,
  ]);

  function closeModal() {
    formik.resetForm();
    setLevyPreview(null);
    setPreviewError(null);
    setIsAccountMissing(false);
    onClose();
  }

  function errorOf(fieldName: keyof BillLevyValues): string | undefined {
    const fieldError = formik.errors[fieldName];
    return (formik.touched[fieldName] || formik.submitCount > 0) &&
      typeof fieldError === "string"
      ? fieldError
      : undefined;
  }

  const unitsBilled = levyPreview?.unitsBilled;
  const hasNoUnits = unitsBilled === 0;
  const billButtonLabel =
    unitsBilled === undefined || hasNoUnits
      ? "Bill units"
      : `Bill ${plural(unitsBilled, "unit")}`;
  const isPreviewUnavailable =
    previewError !== null && !isAccountRequiredError(previewError);

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Bill a levy"
      description="Residents see it in Bills and get reminders automatically."
      dimensions="xl"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={createRequest.isLoading}
            disabled={hasNoUnits || isAccountMissing}
          >
            {billButtonLabel}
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
        {isAccountMissing ? (
          <Callout variant="warning">
            Add your estate account in Settings before billing.{" "}
            <TextLink to={ESTATE_SETTINGS_PATH} className="text-warning-fg">
              Open Settings
            </TextLink>
          </Callout>
        ) : null}
        <Input
          id="bill-levy-name"
          type="text"
          label="Name"
          dimension="md"
          autoComplete="off"
          maxLength={LEVY_NAME_MAXIMUM_LENGTH}
          isRequired
          {...formik.getFieldProps("name")}
          error={errorOf("name")}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            id="bill-levy-amount"
            type="text"
            label="Amount per unit"
            dimension="md"
            prefix="₦"
            inputMode="numeric"
            autoComplete="off"
            isRequired
            {...formik.getFieldProps("amount")}
            onChange={(changeEvent) =>
              void formik.setFieldValue(
                "amount",
                formatNairaInput(changeEvent.target.value),
              )
            }
            error={errorOf("amount")}
          />
          <Input
            id="bill-levy-due-date"
            type="date"
            label="Due date"
            dimension="md"
            min={todayDayKey()}
            isRequired
            {...formik.getFieldProps("dueOn")}
            error={errorOf("dueOn")}
          />
        </div>
        <RadioCardGroup<LevyScope>
          label="Who pays"
          isRequired
          variant="row"
          value={scope}
          onChange={(chosenScope) =>
            void formik.setFieldValue("scope", chosenScope)
          }
          options={[
            {
              value: "ALL_UNITS",
              title:
                estateUnitCount === undefined
                  ? "Every unit"
                  : `Every unit · ${estateUnitCount}`,
              description: "Vacant units go to the landlord",
            },
            {
              value: "CHOSEN_UNITS",
              title: "Choose units",
              description: "By street or block",
            },
          ]}
        />
        {scope === "CHOSEN_UNITS" ? (
          <LevyScopePicker
            streetIds={streetIds}
            blockIds={blockIds}
            onStreetsChange={(chosenStreetIds) =>
              void formik.setFieldValue("streetIds", chosenStreetIds)
            }
            onBlocksChange={(chosenBlockIds) =>
              void formik.setFieldValue("blockIds", chosenBlockIds)
            }
            unitTags={unitTags}
            tags={tags}
            onTagsChange={(chosenTags) =>
              void formik.setFieldValue("tags", chosenTags)
            }
            error={errorOf("blockIds")}
          />
        ) : null}
        <div aria-live="polite">
          <KeyValueList
            variant="panel"
            items={[
              {
                label: "Units billed",
                value: levyPreview
                  ? `${levyPreview.unitsBilled} · ${plural(levyPreview.tenantLines, "tenant")}, ${plural(levyPreview.landlordLines, "landlord")}`
                  : "—",
              },
              {
                label: "Total to collect",
                value: (
                  <strong className="font-figure font-semibold tabular-nums text-content">
                    {levyPreview && amountPerUnitKobo > 0
                      ? formatAmount(levyPreview.totalKobo)
                      : "—"}
                  </strong>
                ),
              },
              { label: "Paid into", value: levyPreview?.paidInto ?? "—" },
            ]}
          />
          {levyPreview?.unassignedLines ? (
            <p className="mt-2 text-sm text-content-secondary">
              {/* Not designed: units with no landlord on Gatepass yet. */}
              {levyPreview.unassignedLines === 1
                ? "1 of these units has no landlord on Gatepass yet. Nobody is told about its bill until one joins."
                : `${levyPreview.unassignedLines} of these units have no landlord on Gatepass yet. Nobody is told about their bills until one joins.`}
            </p>
          ) : null}
          {isPreviewUnavailable ? (
            <p className="mt-2 text-sm text-content-secondary">
              {/* Not designed: the preview could not be read. */}
              We couldn’t work out the summary just now. You can still bill the
              levy.
            </p>
          ) : null}
        </div>
      </form>
    </Modal>
  );
};

export default BillLevyModal;
