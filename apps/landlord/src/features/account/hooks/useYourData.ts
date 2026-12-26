import { AppError, type Schema } from "@gatepass/api-client";
import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

export type DataExport = Schema<"LandlordDataExport">;
export type AccountClosure = Schema<"LandlordAccountDeletion">;

/** While a copy is being prepared the status is read again this often. */
const PREPARING_CHECK_INTERVAL_MILLISECONDS = 30_000;

/** Whether the copy is still on its way: asked for, or being put together. */
export function isDataExportUnderWay(dataExport: DataExport | null): boolean {
  return (
    dataExport?.status === "REQUESTED" || dataExport?.status === "PREPARING"
  );
}

/**
 * `GET /landlord/privacy/export`: the latest request for a copy of the
 * person's data, with the short-lived links of the PDF and the CSV while
 * it is `READY`. `null` when none was ever asked for (the platform answers
 * 404). Read again every 30 seconds while a copy is being prepared; the
 * links expire, so the answer is never kept across visits.
 */
export function useDataExport() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.dataExport(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    staleTime: 0,
    refetchInterval: (query) =>
      isDataExportUnderWay(query.state.data ?? null)
        ? PREPARING_CHECK_INTERVAL_MILLISECONDS
        : false,
    queryFn: async (): Promise<DataExport | null> => {
      try {
        const { data: dataExport } = await apiClient.GET(
          "/landlord/privacy/export",
          {
            params: { header: requireLandlordProfileHeader(landlordProfileId) },
          },
        );
        return dataExport ?? null;
      } catch (thrownValue) {
        const error = toAppError(thrownValue);
        if (error.status === 404 || error.code === "NOT_FOUND") {
          return null;
        }
        throw error;
      }
    },
  });
}

/**
 * `POST /landlord/privacy/export`: asks for a copy of the person's data
 * (one request at a time, and one per 24 hours after a ready one). An
 * `EXPORT_ALREADY_REQUESTED` answer is not a failure here: the request the
 * platform holds is read and shown instead. Never retried automatically.
 */
export function useRequestDataExport() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (): Promise<{
      dataExport: DataExport | null;
      wasAlreadyRequested: boolean;
    }> => {
      const header = requireLandlordProfileHeader(landlordProfileId);
      try {
        const { data: dataExport } = await apiClient.POST(
          "/landlord/privacy/export",
          { params: { header } },
        );
        return { dataExport: dataExport ?? null, wasAlreadyRequested: false };
      } catch (thrownValue) {
        if (
          !(thrownValue instanceof AppError) ||
          thrownValue.code !== "EXPORT_ALREADY_REQUESTED"
        ) {
          throw thrownValue;
        }
        return { dataExport: null, wasAlreadyRequested: true };
      }
    },
    onSuccess({ dataExport }) {
      if (landlordProfileId === null) {
        return;
      }
      const queryKey = queryKeys.dataExport(landlordProfileId);
      if (dataExport !== null) {
        queryClient.setQueryData(queryKey, dataExport);
      }
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** One thing that stops the account from being closed. */
export interface ClosureBlocker {
  code: string;
  message: string;
}

function isClosureBlocker(candidate: unknown): candidate is ClosureBlocker {
  return (
    typeof candidate === "object" &&
    candidate !== null &&
    typeof (candidate as ClosureBlocker).code === "string" &&
    typeof (candidate as ClosureBlocker).message === "string"
  );
}

/**
 * What stops a closure, from a `409 DELETION_BLOCKED` answer
 * (`details[].blockers`). Empty for any other error.
 */
export function closureBlockersOf(error: AppError): ClosureBlocker[] {
  if (error.code !== "DELETION_BLOCKED") {
    return [];
  }
  const blockers = error.detail("blockers");
  return Array.isArray(blockers) ? blockers.filter(isClosureBlocker) : [];
}

interface CloseAccountInput {
  /** From `requireStepUp("ACCOUNT_DELETION")`. */
  stepUpToken: string;
}

/**
 * `POST /landlord/account/deletion` with `X-Step-Up-Token`: asks for the
 * account to be closed. The platform schedules the closure seven days
 * ahead and ends every session; until then the person may sign in and
 * cancel. Throws `DELETION_BLOCKED` (`details.blockers`, for a landlord
 * `ACTIVE_TENANCIES`) and `STEP_UP_REQUIRED`. Never retried automatically.
 *
 * `reason` is required by the contract, but its values are the tenant
 * app's ("I moved out", "Landlord not on it"); no landlord screen asks for
 * one, so `OTHER` is sent. The refund fields are left out: a landlord has
 * no wallet.
 */
export function useCloseAccount() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      stepUpToken,
    }: CloseAccountInput): Promise<AccountClosure> => {
      const { data: closure } = await apiClient.POST(
        "/landlord/account/deletion",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "X-Step-Up-Token": stepUpToken,
            },
          },
          body: { confirmText: "DELETE", reason: "OTHER" },
        },
      );
      if (!closure) {
        throw new Error("The account closure answer was empty.");
      }
      return closure;
    },
  });
}

/**
 * `DELETE /landlord/account/deletion`: "Keep my account" during the seven
 * days before a closure. `/auth/me` is read again afterwards, which clears
 * `user.deletionScheduledFor` and with it the sheet that offered this.
 */
export function useCancelAccountClosure() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async () => {
      await apiClient.DELETE("/landlord/account/deletion", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      await reloadAccount(apiClient).catch(() => null);
    },
  });
}
