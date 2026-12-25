import { useMutation } from "@tanstack/react-query";
import { signInGuard } from "../../../services/session/guardSession";

interface SignInInput {
  guardId: string;
  pin: string;
}

/**
 * Judges a PIN: `POST /guard/sessions` when the platform answers within
 * three seconds, otherwise the cached Argon2id verifier. Always resolves
 * with an outcome the screen switches on.
 */
export function useSignInGuard() {
  return useMutation({
    mutationFn: ({ guardId, pin }: SignInInput) => signInGuard(guardId, pin),
  });
}
