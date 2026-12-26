import { AppError } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import {
  type QueryClient,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { afterPassChanged } from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import {
  type HostRequestAnswer,
  type ShareChannel,
  answerHostRequest,
  createPass,
  endPass,
  extendPass,
  pausePass,
  recordPassShare,
  resumePass,
  revokePass,
  undoRevokePass,
  updatePassOnLatestVersion,
} from "../api/passesApi";
import { analytics } from "../../../lib/analytics";
import type { CreatePassRequest, UpdatePassRequest } from "../model/passForm";
import { noteGateAccess } from "../offline/offlinePassCreation";
import type { Pass, PassDetail } from "../model/passView";

/**
 * Puts the platform's answer into the cached detail at once (the QR and
 * the window re-render from it) and marks every list that reads passes as
 * stale. Pass changes are never optimistic: this runs on the answer only.
 */
function storePassAnswer(
  queryClient: QueryClient,
  tenancyId: string | null,
  pass: Pass,
): void {
  if (tenancyId === null) {
    return;
  }
  queryClient.setQueryData<PassDetail>(
    queryKeys.pass(tenancyId, pass.id),
    (cachedPass) => ({ activity: cachedPass?.activity ?? [], ...cachedPass, ...pass }),
  );
  void afterPassChanged(queryClient, tenancyId);
}

/**
 * "Share pass": `POST /tenant/passes` with the `Idempotency-Key` of this
 * sheet's submission. Throws `PASS_LIMIT_DURATION`, `ACCESS_PAUSED`,
 * `TENANCY_NOT_ACTIVE`, `PASS_STAFF_NOT_ALLOWED` as `AppError`.
 */
export function useCreatePass() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      request,
      idempotencyKey,
    }: {
      request: CreatePassRequest;
      idempotencyKey: string;
    }) => createPass(apiClient, request, idempotencyKey),
    onSuccess(pass, { request }) {
      storePassAnswer(
        queryClient,
        useSessionStore.getState().activeTenancyId,
        pass,
      );
      analytics.track("pass_created", {
        type: pass.type,
        party_size: request.partySize,
        offline: false,
      });
      if (pass.type === "EVENT") {
        analytics.track("event_pass_created", {
          guest_limit: request.event?.guestLimit,
        });
      }
    },
    onError(thrownValue) {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (
        tenancyId !== null &&
        thrownValue instanceof AppError &&
        thrownValue.code === "ACCESS_PAUSED"
      ) {
        // The estate paused gate access: no pass is signed offline either.
        void noteGateAccess(tenancyId, true);
      }
    },
  });
}

/**
 * "Save changes" and "Set time": `PATCH /tenant/passes/{id}` with
 * `If-Match`. When the pass changed elsewhere (`CONFLICT_STALE_VERSION`)
 * the fresh version is read and the same changes are sent once more; a
 * second conflict is thrown. Throws `PASS_LIMIT_DURATION` and
 * `PASS_NOT_EDITABLE` as `AppError`.
 */
export function useUpdatePass() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      passId,
      version,
      changes,
    }: {
      passId: string;
      version: number;
      changes: UpdatePassRequest;
    }) => updatePassOnLatestVersion(apiClient, passId, version, changes),
    onError() {
      // Whatever refused the change, the screens re-read the pass.
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterPassChanged(queryClient, tenancyId);
      }
    },
    onSuccess(pass, { changes }) {
      storePassAnswer(
        queryClient,
        useSessionStore.getState().activeTenancyId,
        pass,
      );
      if (changes.event?.guestLimit !== undefined) {
        analytics.track("event_limit_raised", {
          guest_limit: changes.event.guestLimit,
        });
      } else if (changes.schedule !== undefined) {
        analytics.track("staff_pass_changed", {
          change:
            changes.schedule.daysOfWeek !== undefined
              ? "days"
              : changes.schedule.arrivalAlerts !== undefined
                ? "alerts"
                : "hours",
        });
      } else {
        analytics.track("pass_edited", passProperties(pass));
      }
    },
  });
}

/** `type` and `after_check_in` of a pass event. */
function passProperties(pass: Pass): {
  type: Pass["type"];
  after_check_in: boolean;
} {
  return { type: pass.type, after_check_in: pass.entriesUsed > 0 };
}

/** One of the pass actions that answers the changed pass. */
function usePassAction(
  sendAction: (
    apiClient: ReturnType<typeof useApiClient>,
    passId: string,
  ) => Promise<Pass>,
  /** The analytics event of the action, fired on the platform's answer. */
  trackAction: (pass: Pass) => void,
) {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (passId: string) => sendAction(apiClient, passId),
    onSuccess(pass) {
      storePassAnswer(
        queryClient,
        useSessionStore.getState().activeTenancyId,
        pass,
      );
      trackAction(pass);
    },
  });
}

/** "+1 hour": `POST /tenant/passes/{id}/extend` `{minutes: 60}`. Throws `PASS_LIMIT_DURATION` at the estate's limit. */
export function useExtendPass() {
  return usePassAction(
    (apiClient, passId) => extendPass(apiClient, passId),
    (pass) => analytics.track("pass_extended", passProperties(pass)),
  );
}

/** "Revoke pass": `POST /tenant/passes/{id}/revoke`. One tap, no dialog. */
export function useRevokePass() {
  return usePassAction(revokePass, (pass) =>
    analytics.track("pass_revoked", passProperties(pass)),
  );
}

/** "Undo": `POST /tenant/passes/{id}/revoke/undo`. Throws `PASS_UNDO_WINDOW_PASSED` after 10 seconds. */
export function useUndoRevokePass() {
  return usePassAction(undoRevokePass, (pass) =>
    analytics.track("pass_revoke_undone", passProperties(pass)),
  );
}

/** "Pause pass": `POST /tenant/passes/{id}/pause`. */
export function usePausePass() {
  return usePassAction(pausePass, () =>
    analytics.track("staff_pass_changed", { change: "paused" }),
  );
}

/** Resumes a paused pass: `POST /tenant/passes/{id}/resume`. */
export function useResumePass() {
  return usePassAction(resumePass, () =>
    analytics.track("staff_pass_changed", { change: "resumed" }),
  );
}

/** "End staff pass" / "End event": `POST /tenant/passes/{id}/end`. */
export function useEndPass() {
  return usePassAction(endPass, (pass) => {
    if (pass.type === "EVENT") {
      analytics.track("event_ended");
    } else {
      analytics.track("staff_pass_changed", { change: "ended" });
    }
  });
}

/**
 * Answers a guard's "ask host": `POST /tenant/passes/{id}/extend` with
 * `allowNow` ("Let in now") or `decline` ("Not yet", "No").
 */
export function useAnswerHostRequest() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      passId,
      answer,
    }: {
      passId: string;
      answer: HostRequestAnswer;
    }) => answerHostRequest(apiClient, passId, answer),
    onSuccess(pass) {
      storePassAnswer(
        queryClient,
        useSessionStore.getState().activeTenancyId,
        pass,
      );
    },
  });
}

/**
 * Records that a share target was opened: `POST /tenant/passes/{id}/shares`.
 * Sent when the target is launched (the OS does not report completion). A
 * failure is not shown: the pass was still shared.
 */
export function useRecordPassShare() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      passId,
      channel,
    }: {
      passId: string;
      channel: ShareChannel;
    }) => recordPassShare(apiClient, passId, channel),
    onSuccess(_unused, { passId, channel }) {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        const sharedPass = queryClient.getQueryData<PassDetail>(
          queryKeys.pass(tenancyId, passId),
        );
        if (sharedPass !== undefined) {
          analytics.track("pass_shared", { channel, type: sharedPass.type });
        }
        void queryClient.invalidateQueries({
          queryKey: queryKeys.pass(tenancyId, passId),
        });
      }
    },
  });
}
