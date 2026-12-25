/** not designed: "Change the estate account", opened from 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { CheckCircleIcon, XCircleIcon } from "@heroicons/react/20/solid";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import type {
  SettlementAccountResolveResponse,
  SettlementAccountResponse,
} from "@/api/interfaces/settings";
import {
  getBanksApi,
  resolveSettlementAccountApi,
  updateSettlementAccountApi,
} from "@/api/settings";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { Spinner } from "@/components/ui/loader";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { ACCOUNT_NUMBER_LENGTH, estateAccountSchema } from "@/schema/estate";
import { readErrorText } from "@/utils/functions/api-error";

const FORM_ID = "estate-account-form";
const ACCOUNT_NOT_FOUND_MESSAGE = "We couldn’t find that account.";

/** What the bank said about the number typed so far. */
type AccountLookup =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "found"; resolved: SettlementAccountResolveResponse }
  | { state: "failed"; message: string };

interface EstateAccountModalProps {
  isOpen: boolean;
  /** The residents’ association the account name must match. */
  associationName: string;
  /** The estate already has an account, so saving replaces it. */
  isReplacing: boolean;
  onClose: () => void;
  onSaved: (settlementAccount: SettlementAccountResponse) => void;
}

/**
 * `?modal=account`: bank and 10-digit account number. The account name is
 * looked up at the bank as soon as both are in, and the account can be
 * saved only when the name matches the residents’ association.
 */
const EstateAccountModal = ({
  isOpen,
  isReplacing,
  associationName,
  onClose,
  onSaved,
}: EstateAccountModalProps) => {
  const banksRequest = useFetcher(getBanksApi, { isOpen }, ["isOpen"]);
  const resolveAccountRequest = useRequest(resolveSettlementAccountApi);
  const saveAccountRequest = useRequest(updateSettlementAccountApi);
  const [accountLookup, setAccountLookup] = useState<AccountLookup>({
    state: "idle",
  });
  const latestLookupNumber = useRef(0);

  const formik = useFormik({
    initialValues: { bankCode: "", accountNumber: "" },
    validationSchema: estateAccountSchema,
    async onSubmit(values) {
      const [settlementAccount, error] =
        await saveAccountRequest.makeRequest(values);
      if (error) {
        if (error.code === "ACCOUNT_NOT_FOUND") {
          setAccountLookup({
            state: "failed",
            message: ACCOUNT_NOT_FOUND_MESSAGE,
          });
          return;
        }
        if (error.code === "ACCOUNT_NAME_MISMATCH") {
          setAccountLookup({
            state: "failed",
            // The platform names what it compared against (`expectedName`).
            message: `The account name doesn’t match ${readErrorText(error, "expectedName") ?? associationName}.`,
          });
          return;
        }
        NotifyError(error.message);
        return;
      }
      NotifySuccess("Estate account saved");
      onSaved(settlementAccount);
    },
  });

  const { bankCode, accountNumber } = formik.values;
  const makeResolveRequest = resolveAccountRequest.makeRequest;

  useEffect(() => {
    latestLookupNumber.current += 1;
    const lookupNumber = latestLookupNumber.current;
    const isReadyToLookUp =
      bankCode !== "" && accountNumber.length === ACCOUNT_NUMBER_LENGTH;

    if (!isReadyToLookUp) {
      setAccountLookup({ state: "idle" });
      return;
    }

    setAccountLookup({ state: "checking" });
    async function lookUpAccountName() {
      const [resolved, error] = await makeResolveRequest({
        bankCode,
        accountNumber,
      });
      // A newer bank or number has been typed since: drop this answer.
      if (lookupNumber !== latestLookupNumber.current) {
        return;
      }
      if (error) {
        setAccountLookup({
          state: "failed",
          message:
            error.code === "ACCOUNT_NOT_FOUND"
              ? ACCOUNT_NOT_FOUND_MESSAGE
              : error.message,
        });
        return;
      }
      setAccountLookup({ state: "found", resolved });
    }
    void lookUpAccountName();
    // `makeResolveRequest` is recreated on every render of `useRequest`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankCode, accountNumber]);

  function closeModal() {
    formik.resetForm();
    onClose();
  }

  const isNameMatched =
    accountLookup.state === "found" &&
    accountLookup.resolved.nameMatch === "MATCH";

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title={
        isReplacing ? "Change the estate account" : "Add the estate account"
      }
      description="Service charge and levies settle here the next business day."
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
            isLoading={saveAccountRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty && isNameMatched)}
          >
            Save account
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
        <Select
          id="estate-account-bank"
          label="Bank"
          isRequired
          disabled={!banksRequest.response}
          {...formik.getFieldProps("bankCode")}
          error={
            banksRequest.error
              ? "We couldn’t load the list of banks. Close this and try again."
              : formik.touched.bankCode
                ? formik.errors.bankCode
                : undefined
          }
        >
          <option value="">
            {banksRequest.response ? "Choose a bank" : "Loading banks…"}
          </option>
          {(banksRequest.response ?? []).map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </Select>
        <Input
          id="estate-account-number"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          label="Account number"
          dimension="md"
          isRequired
          maxLength={ACCOUNT_NUMBER_LENGTH}
          className="font-figure"
          {...formik.getFieldProps("accountNumber")}
          onChange={(event) =>
            void formik.setFieldValue(
              "accountNumber",
              event.target.value.replace(/\D/g, ""),
            )
          }
          error={
            formik.touched.accountNumber
              ? formik.errors.accountNumber
              : undefined
          }
        />

        <div aria-live="polite" className="min-h-5 text-base">
          {accountLookup.state === "checking" ? (
            <p className="flex items-center gap-2 text-content-secondary">
              <Spinner className="h-4 w-4 text-primary-500" />
              Checking the account name…
            </p>
          ) : null}
          {accountLookup.state === "found" ? (
            <div className="space-y-1">
              <p className="text-content">
                Account name:{" "}
                <span className="font-semibold">
                  {accountLookup.resolved.accountName}
                </span>
              </p>
              {isNameMatched ? (
                <p className="flex items-center gap-1.5 text-success-fg">
                  <CheckCircleIcon className="h-4 w-4" aria-hidden="true" />
                  Name matches
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-danger-fg">
                  <XCircleIcon className="h-4 w-4" aria-hidden="true" />
                  The account name doesn’t match {associationName}.
                </p>
              )}
            </div>
          ) : null}
          {accountLookup.state === "failed" ? (
            <p className="flex items-center gap-1.5 text-danger-fg">
              <XCircleIcon className="h-4 w-4" aria-hidden="true" />
              {accountLookup.message}
            </p>
          ) : null}
        </div>

        {isReplacing ? (
          <Callout variant="warning">
            Settlements pause for 24 hours after a change. All estate managers
            are told.
          </Callout>
        ) : null}
      </form>
    </Modal>
  );
};

export default EstateAccountModal;
