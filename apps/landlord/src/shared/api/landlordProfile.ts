import { AppError } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import { useActiveLandlordProfileStore } from "../bootstrap/activeLandlordProfile";
import { resolveLandlordContext } from "../bootstrap/landlordContext";

/**
 * The landlord profile `/landlord/**` requests act for: the context the
 * user chose, otherwise the first one of the session.
 */
export function useLandlordProfileId(): string | null {
  const selectedProfileId = useActiveLandlordProfileStore(
    (activeProfile) => activeProfile.selectedProfileId,
  );
  return useSessionStore(
    (session) =>
      resolveLandlordContext(session.memberships, selectedProfileId)
        ?.landlordProfileId ?? null,
  );
}

/**
 * The calls about the person, not a profile: the account closure
 * (`GET`, `POST` and `DELETE /landlord/account/deletion`). The platform
 * does not read the header there, but refuses a request that carries a
 * profile the caller no longer acts for, so it is left off.
 */
const PERSON_PATH_PATTERN = /\/landlord\/account\/deletion$/;

/** Whether a request is one of the calls that carry no landlord profile. */
export function isPersonRequest(requestUrl: string): boolean {
  const queryStart = requestUrl.indexOf("?");
  const requestPath =
    queryStart === -1 ? requestUrl : requestUrl.slice(0, queryStart);
  return PERSON_PATH_PATTERN.test(requestPath);
}

/**
 * `X-Landlord-Profile-Id` for every request, read outside React by
 * `ApiProvider`. Pass the request's URL to leave the header off the calls
 * that are about the person.
 */
export function landlordProfileHeaders(
  requestUrl?: string,
): Record<string, string> {
  if (requestUrl !== undefined && isPersonRequest(requestUrl)) {
    return {};
  }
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
