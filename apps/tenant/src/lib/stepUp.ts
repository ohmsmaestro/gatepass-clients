import { type Schema, AppError } from "@gatepass/api-client";
import { create } from "zustand";

/** What the PIN is asked for (`POST /auth/pin/verify` `purpose`). */
export type StepUpPurpose = Schema<"AuthStepUpPurpose">;

export interface StepUpRequest {
  purpose: StepUpPurpose;
  /** Sheet title; "Confirm it’s you" when left out. */
  title?: string;
  /** Grey line under the title; "Enter your app PIN" when left out. */
  body?: string;
}

interface PendingStepUp extends StepUpRequest {
  /** Changes with every request, so the sheet starts clean. */
  sequence: number;
  resolve: (stepUpToken: string | null) => void;
}

interface StepUpState {
  pending: PendingStepUp | null;
  ask: (request: StepUpRequest) => Promise<string | null>;
  /** Called by the sheet: the token, or `null` when the user closed it. */
  settle: (stepUpToken: string | null) => void;
}

/**
 * The one PIN sheet of the app (`StepUpPinSheet`, mounted by App.tsx) is
 * driven from here, so any hook can ask for the PIN without owning a sheet.
 * The token is handed to the caller and never stored.
 */
export const useStepUpStore = create<StepUpState>()((setState, getState) => ({
  pending: null,
  ask(request) {
    // A second request while one is open cancels the first.
    getState().pending?.resolve(null);
    return new Promise<string | null>((resolve) => {
      setState((currentState) => ({
        pending: {
          ...request,
          sequence: (currentState.pending?.sequence ?? 0) + 1,
          resolve,
        },
      }));
    });
  },
  settle(stepUpToken) {
    const pendingRequest = getState().pending;
    if (pendingRequest === null) {
      return;
    }
    setState({ pending: null });
    pendingRequest.resolve(stepUpToken);
  },
}));

/**
 * Opens the PIN sheet and resolves the single-use `X-Step-Up-Token` once
 * the platform accepted the PIN, or `null` when the user closed the sheet.
 * Obtained immediately before the call that needs it.
 */
export function requestStepUpToken(
  request: StepUpRequest,
): Promise<string | null> {
  return useStepUpStore.getState().ask(request);
}

/** Thrown by `withStepUp` when the user closed the PIN sheet. */
export const STEP_UP_CANCELLED_CODE = "STEP_UP_CANCELLED";

export function isStepUpCancelled(thrownValue: unknown): boolean {
  return (
    thrownValue instanceof AppError &&
    thrownValue.code === STEP_UP_CANCELLED_CODE
  );
}

/**
 * Sends a request, and when the platform answers `STEP_UP_REQUIRED` asks
 * for the PIN and replays the same request with the token. The caller's
 * `send` closes over its body and `Idempotency-Key`, so the replay carries
 * the same key. Throws `STEP_UP_CANCELLED` when the sheet was closed.
 */
export async function withStepUp<Answer>(
  request: StepUpRequest,
  send: (stepUpToken: string | undefined) => Promise<Answer>,
): Promise<Answer> {
  try {
    return await send(undefined);
  } catch (thrownValue) {
    if (
      !(thrownValue instanceof AppError) ||
      thrownValue.code !== "STEP_UP_REQUIRED"
    ) {
      throw thrownValue;
    }
  }
  return sendWithStepUp(request, send);
}

/**
 * Asks for the PIN first, then sends the request with the token: for calls
 * that always need step-up (password change, phone change, deletion).
 */
export async function sendWithStepUp<Answer>(
  request: StepUpRequest,
  send: (stepUpToken: string) => Promise<Answer>,
): Promise<Answer> {
  const stepUpToken = await requestStepUpToken(request);
  if (stepUpToken === null) {
    throw new AppError({
      code: STEP_UP_CANCELLED_CODE,
      message: "",
    });
  }
  return send(stepUpToken);
}
