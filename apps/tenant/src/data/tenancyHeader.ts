import { useSessionStore } from "@gatepass/mobile-shell";

/**
 * The `X-Tenancy-Id` header of a request about the active home. The API
 * provider adds the same header to every request; the contract types make
 * it a required parameter of each `/tenant/**` operation, so the hooks
 * pass it too. Queries are disabled while there is no active home, so the
 * empty value is never sent.
 */
export function tenancyHeader(): { "X-Tenancy-Id": string } {
  return { "X-Tenancy-Id": useSessionStore.getState().activeTenancyId ?? "" };
}
