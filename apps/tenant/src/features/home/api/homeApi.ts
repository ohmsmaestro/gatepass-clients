import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The Home requests as plain functions over the typed client; the hooks
 * wrap them with the query cache.
 */
export type Home = Schema<"TenantHome">;

/**
 * Whether the estate has paused gate access for the home, as `GET
 * /tenant/home` states it. An answer without the block (an older
 * platform) is simply "not stated".
 */
export type HomeAccess = NonNullable<Home["access"]>;

export function homeAccessOf(home: Home): HomeAccess | undefined {
  return home.access ?? undefined;
}

/** Everything Home (16) draws: `GET /tenant/home`, in the active home. */
export async function fetchHome(apiClient: GatepassApiClient): Promise<Home> {
  const { data: home } = await apiClient.GET("/tenant/home", {
    params: { header: tenancyHeader() },
  });
  if (!home) {
    throw new Error("The home answer was empty.");
  }
  return home;
}

/** Every home of the signed-in user: `GET /tenant/tenancies`. */
export async function fetchTenancies(apiClient: GatepassApiClient) {
  const { data: tenancies } = await apiClient.GET("/tenant/tenancies");
  if (!tenancies) {
    throw new Error("The tenancies answer was empty.");
  }
  return tenancies;
}

/**
 * "Let in" / "Decline": `POST /tenant/walk-in-requests/{id}/decision` with
 * the `Idempotency-Key` of this answer. Throws `WALKIN_ALREADY_DECIDED`
 * and `WALKIN_EXPIRED`.
 */
export async function decideWalkIn(
  apiClient: GatepassApiClient,
  walkInRequestId: string,
  decision: "ALLOW" | "DECLINE",
  idempotencyKey: string,
) {
  const { data: walkInRequest } = await apiClient.POST(
    "/tenant/walk-in-requests/{id}/decision",
    {
      params: {
        path: { id: walkInRequestId },
        header: { ...tenancyHeader(), "Idempotency-Key": idempotencyKey },
      },
      body: { decision },
    },
  );
  return walkInRequest;
}
