import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { analytics } from "../../../lib/analytics";
import { toAppError } from "../../../lib/errors";
import { afterMetersChanged } from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import {
  type CreateMeterRequest,
  type ValidateMeterRequest,
  createMeter,
  validateMeter,
} from "../api/powerApi";

/** A DisCo answer about one meter is trusted for five minutes. */
const VALIDATION_STALE_MILLISECONDS = 5 * 60_000;

/** `value`, once it has stopped changing for `delayMilliseconds`. */
export function useDebouncedValue<Value>(
  value: Value,
  delayMilliseconds: number,
): Value {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timeoutHandle = setTimeout(
      () => setDebouncedValue(value),
      delayMilliseconds,
    );
    return () => clearTimeout(timeoutHandle);
  }, [value, delayMilliseconds]);
  return debouncedValue;
}

/**
 * The DisCo's answer about a meter: `POST /tenant/meters/validate`. A
 * lookup, so it is kept as a query: the same DisCo, type and number are
 * asked once, and changing any of them asks again. Pass `null` while the
 * number is not complete.
 */
export function useMeterValidation(request: ValidateMeterRequest | null) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: [
      ...queryKeys.tenancy(activeTenancyId ?? ""),
      "meter-validation",
      request?.disco ?? "",
      request?.type ?? "",
      request?.meterNumber ?? "",
    ],
    enabled: activeTenancyId !== null && request !== null,
    staleTime: VALIDATION_STALE_MILLISECONDS,
    retry: false,
    queryFn: () => {
      if (request === null) {
        throw new Error("There is no meter to check.");
      }
      return validateMeter(apiClient, request).then(
        (validation) => {
          analytics.track("meter_validated", {
            disco: request.disco,
            type: request.type,
            result: "found",
          });
          return validation;
        },
        (thrownValue: unknown) => {
          analytics.track("meter_validated", {
            disco: request.disco,
            type: request.type,
            result: toAppError(thrownValue).code,
          });
          throw thrownValue;
        },
      );
    },
  });
}

/**
 * "Save meter": `POST /tenant/meters` with the `Idempotency-Key` of this
 * submission; the saved meters, Home and Bills are read again after it.
 */
export function useCreateMeter() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (submission: {
      request: CreateMeterRequest;
      idempotencyKey: string;
    }) => createMeter(apiClient, submission.request, submission.idempotencyKey),
    onSuccess(_meter, { request }) {
      analytics.track("meter_saved", {
        disco: request.disco,
        type: request.type,
      });
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterMetersChanged(queryClient, tenancyId);
      }
    },
  });
}
