import type { Schema } from "@gatepass/api-client";
import { useMutation } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import { syncGuardDirectory } from "../../../services/sync/guardDirectorySync";

export type SaveGuardPinInput =
  | { mode: "setup"; setupCode: string; pin: string }
  | { mode: "reset"; resetCode: string; pin: string };

export type SaveGuardPinResult =
  { mode: "setup"; setup: Schema<"GuardSetupResponse"> } | { mode: "reset" };

/**
 * Saves a guard's PIN: the first one with a setup code (`POST
 * /guard/guards/setup`) or a new one with a reset code (`POST
 * /guard/guards/pin-reset`). The guard list is synced before the result is
 * returned, so the new verifier is on the phone when the guard reaches 71.
 */
export function useSaveGuardPin() {
  return useMutation({
    async mutationFn(input: SaveGuardPinInput): Promise<SaveGuardPinResult> {
      if (input.mode === "setup") {
        const setup = await guardApi.setUpGuardPin(input.setupCode, input.pin);
        await syncGuardDirectory();
        return { mode: "setup", setup };
      }
      await guardApi.resetGuardPin(input.resetCode, input.pin);
      await syncGuardDirectory();
      return { mode: "reset" };
    },
  });
}
