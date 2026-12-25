import {
  AppError,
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
const DEFAULT_TIMEOUT_MILLISECONDS = 5_000;
/** Sign-in gives the network three seconds before the phone decides alone. */
const SIGN_IN_TIMEOUT_MILLISECONDS = 3_000;
/** A snapshot page can be large on a slow link. */
const SYNC_TIMEOUT_MILLISECONDS = 20_000;
const SYNC_PAGE_LIMIT = 500;

interface ApiCredentials {
  deviceToken: string | null;
  guardToken: string | null;
}

const credentials: ApiCredentials = { deviceToken: null, guardToken: null };

type DeviceRevokedListener = () => void;
type GuardSessionEndedListener = () => void;

let onDeviceRevoked: DeviceRevokedListener | null = null;
let onGuardSessionEnded: GuardSessionEndedListener | null = null;

export function setDeviceToken(deviceToken: string | null): void {
  credentials.deviceToken = deviceToken;
}

export function setGuardToken(guardToken: string | null): void {
  credentials.guardToken = guardToken;
}

export function hasGuardToken(): boolean {
  return credentials.guardToken !== null;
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
    getDefaultHeaders: () => ({
      "X-Client": CLIENT_NAME,
      "X-App-Version": environment.appVersion,
    }),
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

/** Runs a call and reports a revoked phone before the error reaches the caller. */
async function request<Answer>(
  call: () => Promise<{ data?: Answer }>,
): Promise<Answer> {
  try {
    const { data } = await call();
    return data as Answer;
  } catch (thrownValue) {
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
};
