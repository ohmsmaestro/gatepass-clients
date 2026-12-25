import { AppError } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import { resolveLandlordContext } from "../bootstrap/landlordContext";

/** The landlord profile `/landlord/**` requests act for, from the session. */
export function useLandlordProfileId(): string | null {
  return useSessionStore(
    (session) =>
      resolveLandlordContext(session.memberships)?.landlordProfileId ?? null,
  );
}

/** `X-Landlord-Profile-Id` for every request, read outside React by `ApiProvider`. */
export function landlordProfileHeaders(): Record<string, string> {
  const landlordContext = resolveLandlordContext(
    useSessionStore.getState().memberships,
  );
  return landlordContext
    ? { "X-Landlord-Profile-Id": landlordContext.landlordProfileId }
    : {};
}

/**
 * The header parameters of a `/landlord/**` operation. Throws when the
 * account has no landlord context, so no request goes out without one.
 */
export function requireLandlordProfileHeader(
  landlordProfileId: string | null,
): {
  "X-Landlord-Profile-Id": string;
} {
  if (landlordProfileId === null) {
    throw new AppError({
      code: "ACCESS_DENIED",
      message: "This account has no landlord profile.",
    });
  }
  return { "X-Landlord-Profile-Id": landlordProfileId };
}
