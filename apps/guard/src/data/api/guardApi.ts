import {
  AppError,
  NETWORK_ERROR_CODE,
  type GatepassApiClient,
  type Schema,
  createGatepassApiClient,
} from "@gatepass/api-client";
import { environment } from "../../app/env";

/**
 * The only place that knows HTTP (guard ARCHITECTURE section 4, rule 5).
 *
 * `Public` calls carry no token, `Device` calls the device token issued at
 * enrolment, `Guard` calls the guard session token from `POST
 * /guard/sessions`. Failed calls throw `AppError` with the contract's code.
 */
const CLIENT_NAME = "guard-app";
/** Gate phones are Android only (guard ARCHITECTURE, ADR-01). */
const CLIENT_PLATFORM = "ANDROID";
/**
 * The forced-update refusal (platform SYSTEM_DESIGN section 3): every
 * `/guard/**` call except the event upload is answered `426` while this
 * build is below the minimum, with the store link in `details[0].updateUrl`.
 */
const APP_UPDATE_REQUIRED_CODE = "APP_UPDATE_REQUIRED";
const APP_UPDATE_REQUIRED_STATUS = 426;
// Timeouts of guard ARCHITECTURE section 7: 5 s default, 3 s sign-in,
// 1.5 s verify, 20 s uploads.
const DEFAULT_TIMEOUT_MILLISECONDS = 5_000;
/** Sign-in gives the network three seconds before the phone decides alone. */
const SIGN_IN_TIMEOUT_MILLISECONDS = 3_000;
/** A snapshot page can be large on a slow link. */
const SYNC_TIMEOUT_MILLISECONDS = 20_000;
const SYNC_PAGE_LIMIT = 500;
/** The online double-check must not hold the verdict screen (section 7.4). */
const VERIFY_TIMEOUT_MILLISECONDS = 1_500;
/** A batch of 100 events on a slow link. */
const UPLOAD_TIMEOUT_MILLISECONDS = 20_000;
const SOS_TIMEOUT_MILLISECONDS = 4_000;
/** A photo of about 80 KB on a slow link. */
const FILE_UPLOAD_TIMEOUT_MILLISECONDS = 20_000;
const SHIFT_LOG_PAGE_LIMIT = 100;

interface ApiCredentials {
  deviceToken: string | null;
  guardToken: string | null;
}

const credentials: ApiCredentials = { deviceToken: null, guardToken: null };

type DeviceRevokedListener = () => void;
type GuardSessionEndedListener = () => void;
/** Resolves the new guard token, or `null` when the platform refuses to renew. */
type GuardTokenRenewer = () => Promise<string | null>;

/** What the local log keeps of a failed call: never the message or the body. */
export interface FailedCall {
  code: string;
  status: number | null;
  /** The platform's `traceId` from the error envelope. */
  traceId: string | null;
}
type FailedCallListener = (failedCall: FailedCall) => void;
/** `updateUrl` is the store link of the refusal; `null` once a call is accepted again. */
type AppUpdateRequiredListener = (
  update: { updateUrl: string | null } | null,
) => void;

let onDeviceRevoked: DeviceRevokedListener | null = null;
let onGuardSessionEnded: GuardSessionEndedListener | null = null;
let renewGuardToken: GuardTokenRenewer | null = null;
let onFailedCall: FailedCallListener | null = null;
let onAppUpdateRequired: AppUpdateRequiredListener | null = null;
let isAppUpdateRequired = false;

export function setDeviceToken(deviceToken: string | null): void {
  credentials.deviceToken = deviceToken;
}

export function setGuardToken(guardToken: string | null): void {
  credentials.guardToken = guardToken;
}

/** The device token, for the realtime connection's `CONNECT` frame. */
export function currentDeviceToken(): string | null {
  return credentials.deviceToken;
}

export function hasGuardToken(): boolean {
  return credentials.guardToken !== null;
}

/** The guard session token, to keep with a request that outlives the session. */
export function currentGuardToken(): string | null {
  return credentials.guardToken;
}

/** `DEVICE_REVOKED` on any call: the app wipes and returns to enrolment. */
export function setDeviceRevokedListener(
  listener: DeviceRevokedListener | null,
): void {
  onDeviceRevoked = listener;
}

/** The platform no longer accepts the guard token: back to the guard picker. */
export function setGuardSessionEndedListener(
  listener: GuardSessionEndedListener | null,
): void {
  onGuardSessionEnded = listener;
}

/**
 * `401 AUTH_TOKEN_EXPIRED` on a `Guard` call (GRD-116, SYSTEM_DESIGN
 * section 6): the session is renewed and the call sent again with the new
 * token, instead of ending the session. The renewer throws when the
 * platform could not be reached (the session is kept and the call fails as
 * any call without signal) and resolves `null` only when the platform
 * refuses to renew, which is what ends the session.
 */
export function setGuardTokenRenewer(renewer: GuardTokenRenewer | null): void {
  renewGuardToken = renewer;
}

/**
 * Every failed call is reported here with its code, status and `traceId`,
 * for the local log (SYSTEM_DESIGN sections 15 and 21, GRD-116).
 */
export function setFailedCallListener(
  listener: FailedCallListener | null,
): void {
  onFailedCall = listener;
}

/**
 * Told when the platform refuses this build (`426 APP_UPDATE_REQUIRED`) and
 * again, with `null`, when a later call is accepted.
 */
export function setAppUpdateRequiredListener(
  listener: AppUpdateRequiredListener | null,
): void {
  onAppUpdateRequired = listener;
}

/**
 * A gate must keep working on an old build: the phone verifies from its
 * own cache and the event upload is never refused. So a refused build is
 * handed to callers as a call that did not get through (`NETWORK_ERROR`),
 * which sends each of them down its no-signal path: sign-in is judged on
 * the phone, requests wait in the outbox instead of being marked refused,
 * an emergency alert goes out by SMS. The refusal itself is the `cause`
 * (`isAppUpdateRequiredError` in `lib/errors.ts` reads it).
 */
function asUnreachablePlatform(refusal: AppError): AppError {
  return new AppError({
    code: NETWORK_ERROR_CODE,
    message: refusal.message,
    ...(refusal.traceId === undefined ? {} : { traceId: refusal.traceId }),
    ...(refusal.requestId === undefined
      ? {}
      : { requestId: refusal.requestId }),
    cause: refusal,
  });
}

function noteAppUpdateRequired(refusal: AppError): void {
  const updateUrl = refusal.detail("updateUrl");
  isAppUpdateRequired = true;
  onAppUpdateRequired?.({
    updateUrl: typeof updateUrl === "string" ? updateUrl : null,
  });
}

/** A call the version check applies to was accepted: the build is supported again. */
function noteCallAccepted(): void {
  if (isAppUpdateRequired) {
    isAppUpdateRequired = false;
    onAppUpdateRequired?.(null);
  }
}

function reportFailedCall(thrownValue: unknown): void {
  if (thrownValue instanceof AppError) {
    onFailedCall?.({
      code: thrownValue.code,
      status: thrownValue.status ?? null,
      traceId: thrownValue.traceId ?? null,
    });
  }
}

/** Sent with every call: who is calling, which build, which platform. */
function defaultHeaders(): Record<string, string> {
  return {
    "X-Client": CLIENT_NAME,
    "X-App-Version": environment.appVersion,
    "X-App-Platform": CLIENT_PLATFORM,
  };
}

function createClient(
  tokenKind: "none" | "device" | "guard",
  requestTimeoutMilliseconds: number,
): GatepassApiClient {
  return createGatepassApiClient({
    baseUrl: environment.apiUrl,
    requestTimeoutMilliseconds,
    getAccessToken: () =>
      tokenKind === "device"
        ? credentials.deviceToken
        : tokenKind === "guard"
          ? credentials.guardToken
          : null,
    getDefaultHeaders: defaultHeaders,
    ...(tokenKind === "guard"
      ? {
          refreshAccessToken: () =>
            renewGuardToken === null
              ? Promise.resolve(null)
              : renewGuardToken(),
        }
      : {}),
    onSessionExpired() {
      if (tokenKind === "guard") {
        onGuardSessionEnded?.();
      }
    },
  });
}

const publicClient = createClient("none", DEFAULT_TIMEOUT_MILLISECONDS);
const deviceClient = createClient("device", DEFAULT_TIMEOUT_MILLISECONDS);
const signInClient = createClient("device", SIGN_IN_TIMEOUT_MILLISECONDS);
const syncClient = createClient("device", SYNC_TIMEOUT_MILLISECONDS);
const guardClient = createClient("guard", DEFAULT_TIMEOUT_MILLISECONDS);
const uploadClient = createClient("device", UPLOAD_TIMEOUT_MILLISECONDS);
const verifyClient = createClient("guard", VERIFY_TIMEOUT_MILLISECONDS);
/** An emergency alert is retried every two seconds; one try must not outlive that by much. */
const sosGuardClient = createClient("guard", SOS_TIMEOUT_MILLISECONDS);
const sosDeviceClient = createClient("device", SOS_TIMEOUT_MILLISECONDS);

/** A signed event batch: the exact body text and its signature headers. */
export interface SignedBatchUpload {
  body: string;
  headers: {
    "X-Device-Signature": string;
    "X-Device-Signature-Alg": "ed25519";
  };
}

/**
 * One queued analytics event as it is uploaded (PRD section 9). The
 * estate, gate and device come from the device token and the app version
 * from `X-App-Version`; `guardHash` is the hashed guard id.
 */
// Adopt when contract field lands
export interface GuardAnalyticsEventUpload {
  name: string;
  /** ISO-8601, trusted time. */
  at: string;
  guardHash: string | null;
  properties: Record<string, string | number | boolean | null>;
}

// Adopt when contract field lands
interface GuardAnalyticsBatchRequest {
  events: GuardAnalyticsEventUpload[];
}

/**
 * `POST /guard/analytics/events` is not in the generated contract yet, so
 * the call goes through this narrow type instead of the typed paths.
 */
// Adopt when contract field lands
interface AnalyticsUploadClient {
  POST(
    path: "/guard/analytics/events",
    init: {
      params: { header: { "Idempotency-Key": string } };
      body: GuardAnalyticsBatchRequest;
    },
  ): Promise<{ data?: unknown }>;
}

/** A body signed with the device key: the exact text and its signature headers. */
export interface SignedBody {
  body: string;
  headers: {
    "X-Device-Signature": string;
    "X-Device-Signature-Alg": "ed25519";
  };
}

/**
 * Runs a call and reports a revoked phone or a refused build before the
 * error reaches the caller. `isVersionChecked` is false for the event
 * upload, which the platform accepts from any build: its success says
 * nothing about whether the build is supported.
 */
async function request<Answer>(
  call: () => Promise<{ data?: Answer }>,
  isVersionChecked = true,
): Promise<Answer> {
  try {
    const { data } = await call();
    if (isVersionChecked) {
      noteCallAccepted();
    }
    return data as Answer;
  } catch (thrownValue) {
    reportFailedCall(thrownValue);
    if (
      thrownValue instanceof AppError &&
      (thrownValue.code === APP_UPDATE_REQUIRED_CODE ||
        thrownValue.status === APP_UPDATE_REQUIRED_STATUS)
    ) {
      noteAppUpdateRequired(thrownValue);
      throw asUnreachablePlatform(thrownValue);
    }
    if (
      thrownValue instanceof AppError &&
      thrownValue.code === "DEVICE_REVOKED"
    ) {
      onDeviceRevoked?.();
    }
    throw thrownValue;
  }
}

export const guardApi = {
  /** Public. Shows which gate an enrolment code belongs to. */
  lookupEnrolmentCode(code: string) {
    return request<Schema<"GuardEnrolLookupResponse">>(() =>
      publicClient.POST("/guard/devices/enrol/lookup", { body: { code } }),
    );
  },

  /** Public. Binds the phone to the gate and returns the device token. */
  enrolDevice(enrolRequest: Schema<"GuardEnrolRequest">) {
    return request<Schema<"GuardEnrolResponse">>(() =>
      publicClient.POST("/guard/devices/enrol", { body: enrolRequest }),
    );
  },

  /** Device. The guard picker with today's roster status. */
  listGuards() {
    return request<Schema<"GuardGuardPickerList">>(() =>
      deviceClient.GET("/guard/guards"),
    );
  },

  /** Device. One page of the gate cache. */
  pullSync(cursor: string | null) {
    return request<Schema<"GuardSyncResponse">>(() =>
      syncClient.GET("/guard/sync", {
        params: {
          query: {
            ...(cursor === null ? {} : { cursor }),
            limit: SYNC_PAGE_LIMIT,
          },
        },
      }),
    );
  },

  /** Device. Whose `CHK-` setup code this is. */
  lookupSetupCode(setupCode: string) {
    return request<Schema<"GuardSetupLookupResponse">>(() =>
      deviceClient.POST("/guard/guards/setup/lookup", { body: { setupCode } }),
    );
  },

  /** Device. Creates the guard's first PIN. */
  setUpGuardPin(setupCode: string, pin: string) {
    return request<Schema<"GuardSetupResponse">>(() =>
      deviceClient.POST("/guard/guards/setup", { body: { setupCode, pin } }),
    );
  },

  /** Device. Sets a new PIN with an `RST-` reset code. */
  resetGuardPin(resetCode: string, pin: string) {
    return request<Schema<"GuardGuard">>(() =>
      deviceClient.POST("/guard/guards/pin-reset", {
        body: { resetCode, pin },
      }),
    );
  },

  /** Device. Signs a guard in with the PIN. */
  createSession(guardId: string, pin: string) {
    return request<Schema<"GuardSession">>(() =>
      signInClient.POST("/guard/sessions", { body: { guardId, pin } }),
    );
  },

  /** Device. Upgrades an offline sign-in without asking for the PIN again. */
  createSessionFromOfflineAssertion(
    offlineAssertion: Schema<"GuardOfflineAssertion">,
  ) {
    return request<Schema<"GuardSession">>(() =>
      signInClient.POST("/guard/sessions", {
        body: { guardId: offlineAssertion.guardId, offlineAssertion },
      }),
    );
  },

  /** Guard. Drops the guard session. */
  async deleteCurrentSession(): Promise<void> {
    await request(() => guardClient.DELETE("/guard/sessions/current"));
  },

  /** Guard. The start-of-shift briefing. */
  getCurrentShift() {
    return request<Schema<"GuardShiftBriefing">>(() =>
      guardClient.GET("/guard/shift/current"),
    );
  },

  /** Guard, idempotent. Begins the shift. */
  startShift(idempotencyKey: string, shiftId: string | null) {
    return request<Schema<"GuardShift">>(() =>
      guardClient.POST("/guard/shift/start", {
        params: { header: { "Idempotency-Key": idempotencyKey } },
        body: shiftId === null ? {} : { shiftId },
      }),
    );
  },

  /** Guard, idempotent. Ends the shift and stores the handover. */
  handOverShift(
    idempotencyKey: string,
    handover: Schema<"GuardHandoverRequest">,
    /** The token of the session that ended the shift, once that session is gone. */
    sessionToken: string | null = null,
  ) {
    const client =
      sessionToken === null
        ? guardClient
        : createGatepassApiClient({
            baseUrl: environment.apiUrl,
            requestTimeoutMilliseconds: DEFAULT_TIMEOUT_MILLISECONDS,
            getAccessToken: () => sessionToken,
            getDefaultHeaders: defaultHeaders,
          });
    return request<Schema<"GuardHandoverResponse">>(() =>
      client.POST("/guard/shift/handover", {
        params: { header: { "Idempotency-Key": idempotencyKey } },
        body: handover,
      }),
    );
  },

  /**
   * Device. Uploads gate events. The body is sent byte for byte as it was
   * signed. `isLastAttempt` is the one upload before a revoked phone is
   * wiped: a `DEVICE_REVOKED` answer is then not reported again.
   */
  async uploadEvents(
    idempotencyKey: string,
    batch: SignedBatchUpload,
    isLastAttempt = false,
  ) {
    const send = async () => {
      const { data } = await uploadClient.POST("/guard/events/batch", {
        params: {
          header: { "Idempotency-Key": idempotencyKey, ...batch.headers },
        },
        // Parsed only to satisfy the typed client; `bodySerializer` sends
        // the signed text itself.
        body: [] as Schema<"GuardEventBatchRequest">,
        bodySerializer: () => batch.body,
      });
      return { data };
    };
    if (isLastAttempt) {
      try {
        return (await send()).data as Schema<"GuardEventBatchResponse">;
      } catch (thrownValue) {
        reportFailedCall(thrownValue);
        throw thrownValue;
      }
    }
    return request<Schema<"GuardEventBatchResponse">>(send, false);
  },

  /**
   * Device. Uploads a batch of queued analytics events (GRD-126). Like the
   * event upload it is accepted from any build, so its answer says nothing
   * about whether the build is supported. Throws `AppError`; `404` while
   * the platform does not serve the endpoint.
   */
  // Adopt when contract field lands
  async uploadAnalyticsEvents(
    idempotencyKey: string,
    events: GuardAnalyticsEventUpload[],
  ): Promise<void> {
    await request<unknown>(
      () =>
        (uploadClient as unknown as AnalyticsUploadClient).POST(
          "/guard/analytics/events",
          {
            params: { header: { "Idempotency-Key": idempotencyKey } },
            body: { events },
          },
        ),
      false,
    );
  },

  /** Device. Telemetry; the answer carries `serverTime` and a sync hint. */
  sendHeartbeat(heartbeat: Schema<"GuardHeartbeatRequest">) {
    return request<Schema<"GuardHeartbeatResponse">>(() =>
      deviceClient.POST("/guard/device/heartbeat", { body: heartbeat }),
    );
  },

  /** Guard. The online double-check of a local verdict (1.5 s). */
  verifyOnline(subject: { token: string } | { gateCode: string }) {
    return request<Schema<"GuardVerifyResponse">>(() =>
      verifyClient.POST("/guard/verify", { body: subject }),
    );
  },

  /** Guard. Asks the host to allow an early guest or extend an ended pass. */
  askHost(passId: string, kind: Schema<"GuardAskHostRequest">["kind"]) {
    return request<Schema<"GuardAskHostResponse">>(() =>
      guardClient.POST("/guard/passes/{id}/ask-host", {
        params: { path: { id: passId } },
        body: { kind },
      }),
    );
  },

  /** Device. Whose `RST-` reset code this is. */
  lookupPinResetCode(resetCode: string) {
    return request<Schema<"GuardPinResetLookupResponse">>(() =>
      deviceClient.POST("/guard/guards/pin-reset/lookup", {
        body: { resetCode },
      }),
    );
  },

  /** Guard. The signed-in guard with the estate, gate and open shift. */
  getMe() {
    return request<Schema<"GuardMe">>(() => guardClient.GET("/guard/me"));
  },

  /** Guard. Changes the shift PIN. */
  async changePin(currentPin: string, newPin: string): Promise<void> {
    await request(() =>
      guardClient.PUT("/guard/me/pin", { body: { currentPin, newPin } }),
    );
  },

  /** Guard. One page of the platform's log of this shift. */
  getShiftLog(cursor: string | null) {
    return request<Schema<"GuardShiftLogResponse">>(() =>
      guardClient.GET("/guard/shift/log", {
        params: {
          query: {
            ...(cursor === null ? {} : { cursor }),
            limit: SHIFT_LOG_PAGE_LIMIT,
          },
        },
      }),
    );
  },

  /** Guard, idempotent. Opens a masked call; the answer is the number to dial. */
  startCall(idempotencyKey: string, call: Schema<"GuardStartCallRequest">) {
    return request<Schema<"GuardStartCallResponse">>(() =>
      guardClient.POST("/guard/calls", {
        params: { header: { "Idempotency-Key": idempotencyKey } },
        body: call,
      }),
    );
  },

  /** Guard, idempotent. What the guard heard on a masked call. */
  recordCallOutcome(
    idempotencyKey: string,
    callId: string,
    outcome: Schema<"GuardCallOutcome">,
  ) {
    return request<Schema<"GuardCallOutcomeResponse">>(() =>
      guardClient.POST("/guard/calls/{id}/outcome", {
        params: {
          header: { "Idempotency-Key": idempotencyKey },
          path: { id: callId },
        },
        body: { outcome },
      }),
    );
  },

  /** Guard, idempotent. Asks the resident about a visitor without a pass. */
  createWalkIn(
    idempotencyKey: string,
    walkIn: Schema<"GuardCreateWalkInRequest">,
  ) {
    return request<Schema<"GuardWalkInRequest">>(() =>
      guardClient.POST("/guard/walk-ins", {
        params: { header: { "Idempotency-Key": idempotencyKey } },
        body: walkIn,
      }),
    );
  },

  /** Guard. The poll behind the waiting screen. */
  getWalkIn(walkInRequestId: string) {
    return request<Schema<"GuardWalkInRequest">>(() =>
      guardClient.GET("/guard/walk-ins/{id}", {
        params: { path: { id: walkInRequestId } },
      }),
    );
  },

  /** Guard, idempotent. Checks an approved walk-in visitor in. */
  admitWalkIn(
    idempotencyKey: string,
    walkInRequestId: string,
    plate: string | null,
  ) {
    return request<Schema<"GuardVisit">>(() =>
      guardClient.POST("/guard/walk-ins/{id}/admit", {
        params: {
          header: { "Idempotency-Key": idempotencyKey },
          path: { id: walkInRequestId },
        },
        body: plate === null ? {} : { plate },
      }),
    );
  },

  /** Guard, idempotent. The visitor was sent away. */
  turnAwayWalkIn(idempotencyKey: string, walkInRequestId: string) {
    return request<Schema<"GuardWalkInRequest">>(() =>
      guardClient.POST("/guard/walk-ins/{id}/turn-away", {
        params: {
          header: { "Idempotency-Key": idempotencyKey },
          path: { id: walkInRequestId },
        },
      }),
    );
  },

  /** Guard, idempotent. The guard withdrew the request. */
  cancelWalkIn(idempotencyKey: string, walkInRequestId: string) {
    return request<Schema<"GuardWalkInRequest">>(() =>
      guardClient.POST("/guard/walk-ins/{id}/cancel", {
        params: {
          header: { "Idempotency-Key": idempotencyKey },
          path: { id: walkInRequestId },
        },
      }),
    );
  },

  /** Guard, idempotent. Reports an incident to the estate office. */
  reportIncident(
    idempotencyKey: string,
    incident: Schema<"GuardReportIncidentRequest">,
  ) {
    return request<Schema<"GuardReportIncidentResponse">>(() =>
      guardClient.POST("/guard/incidents", {
        params: { header: { "Idempotency-Key": idempotencyKey } },
        body: incident,
      }),
    );
  },

  /**
   * Idempotent. Raises an emergency alert: with the guard token when there
   * is one, otherwise with the device token and `signed`, the body as the
   * device key signed it (the guard signed in offline).
   */
  sendSos(
    idempotencyKey: string,
    alert: Schema<"GuardSendSosRequest">,
    signed: SignedBody | null,
  ) {
    if (signed === null) {
      return request<Schema<"GuardSosAlert">>(() =>
        sosGuardClient.POST("/guard/sos", {
          params: { header: { "Idempotency-Key": idempotencyKey } },
          body: alert,
        }),
      );
    }
    return request<Schema<"GuardSosAlert">>(() =>
      sosDeviceClient.POST("/guard/sos", {
        params: {
          header: { "Idempotency-Key": idempotencyKey, ...signed.headers },
        },
        body: alert,
        // The signed text itself is sent, byte for byte.
        bodySerializer: () => signed.body,
      }),
    );
  },

  /** Guard. Who the alert has reached. */
  getSos(incidentId: string) {
    return request<Schema<"GuardSosAlert">>(() =>
      guardClient.GET("/guard/sos/{id}", {
        params: { path: { id: incidentId } },
      }),
    );
  },

  /** Guard, idempotent. "I’m safe now". */
  cancelSos(idempotencyKey: string, incidentId: string) {
    return request<Schema<"GuardSosAlert">>(() =>
      guardClient.POST("/guard/sos/{id}/cancel", {
        params: {
          header: { "Idempotency-Key": idempotencyKey },
          path: { id: incidentId },
        },
      }),
    );
  },

  /**
   * Another gate's alert was shown on this phone. With the guard token, or
   * with the device token and the signed body when nobody holds one.
   */
  markIncidentSeen(
    incidentId: string,
    seen: Schema<"GuardIncidentSeenRequest">,
    signed: SignedBody | null,
  ) {
    if (signed === null) {
      return request<Schema<"GuardIncident">>(() =>
        guardClient.POST("/guard/incidents/{id}/seen", {
          params: { path: { id: incidentId } },
          body: seen,
        }),
      );
    }
    return request<Schema<"GuardIncident">>(() =>
      deviceClient.POST("/guard/incidents/{id}/seen", {
        params: { path: { id: incidentId }, header: signed.headers },
        body: seen,
        bodySerializer: () => signed.body,
      }),
    );
  },

  /** Guard. "On the way" to another gate's alert. */
  respondToIncident(
    incidentId: string,
    response: Schema<"GuardIncidentResponseRequest">,
  ) {
    return request<Schema<"GuardIncident">>(() =>
      guardClient.POST("/guard/incidents/{id}/response", {
        params: { path: { id: incidentId } },
        body: response,
      }),
    );
  },

  /** A pre-signed upload slot; with the guard token, else the device token. */
  createFileUpload(file: Schema<"GuardCreateFileUploadRequest">) {
    const client = credentials.guardToken === null ? deviceClient : guardClient;
    return request<Schema<"GuardFileUploadSlot">>(() =>
      client.POST("/guard/files", { body: file }),
    );
  },

  /**
   * Sends a file's bytes to its pre-signed slot. Not a platform call: the
   * URL is the object store's, so no token goes with it. Throws `AppError`
   * (a network error when nothing answered).
   */
  async uploadFileBytes(
    slot: Schema<"GuardFileUploadSlot">,
    localUri: string,
    contentType: string,
  ): Promise<void> {
    const abortController = new AbortController();
    const timeout = setTimeout(
      () => abortController.abort(),
      FILE_UPLOAD_TIMEOUT_MILLISECONDS,
    );
    try {
      const localFile = await fetch(localUri);
      const fileBytes = await localFile.blob();
      const answer = await fetch(slot.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType, ...slot.headers },
        body: fileBytes,
        signal: abortController.signal,
      });
      if (!answer.ok) {
        throw new AppError({
          code: "FILE_UPLOAD_REFUSED",
          message: "The file store refused the upload.",
          status: answer.status,
        });
      }
    } catch (thrownValue) {
      const uploadError =
        thrownValue instanceof AppError
          ? thrownValue
          : new AppError({
              code: "NETWORK_ERROR",
              message: "The file could not be uploaded.",
              cause: thrownValue,
            });
      reportFailedCall(uploadError);
      throw uploadError;
    } finally {
      clearTimeout(timeout);
    }
  },

  /** The size of a local file in bytes, or `null` when it cannot be read. */
  async localFileSize(localUri: string): Promise<number | null> {
    try {
      const localFile = await fetch(localUri);
      return (await localFile.blob()).size;
    } catch {
      return null;
    }
  },
};
