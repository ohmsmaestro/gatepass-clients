import { useCallback, useEffect, useRef, useState } from "react";
import { createContainer } from "unstated-next";
import type { RequestResult } from "@/api/client/request";
import type {
  Block,
  EstateProfile,
  Gate,
  ServiceChargeBand,
  Street,
} from "@/api/interfaces/settings";
import {
  getBlocksApi,
  getServiceChargeBandsApi,
  getStreetsApi,
} from "@/api/reference";
import type { TeamMember } from "@/api/interfaces/team";
import { getEstateProfileApi, getGatesApi } from "@/api/settings";
import { getTeamApi } from "@/api/team";
import AuthContext from "./auth-context";
import CacheContext from "./cache-context";

/** The cache tag that refreshes every list here (SYSTEM_DESIGN section 11). */
const REFERENCE_TAGS = ["reference"] as const;
/** The team is also refreshed by `invalidate("team")`. */
const TEAM_TAGS = ["team"] as const;

/**
 * One lazily loaded, cached piece of estate reference data. `ensure` loads
 * it the first time a screen asks; `refresh` loads it again after a change;
 * `set` stores a value a screen already holds (the profile it just saved).
 */
function useCachedResource<Resource>(
  fetchResource: () => Promise<RequestResult<Resource>>,
  estateId: string | undefined,
) {
  const [resource, setResource] = useState<Resource | null>(null);
  const requestInFlight = useRef<Promise<void> | null>(null);
  const loadedEstateId = useRef(estateId);

  const refresh = useCallback(() => {
    if (requestInFlight.current) {
      return requestInFlight.current;
    }
    const requestedEstateId = loadedEstateId.current;
    requestInFlight.current = fetchResource().then(([data, error]) => {
      requestInFlight.current = null;
      // A response for an estate the user has since left is dropped.
      if (!error && requestedEstateId === loadedEstateId.current) {
        setResource(data);
      }
    });
    return requestInFlight.current;
  }, [fetchResource]);

  const ensure = useCallback(() => {
    if (resource === null) {
      void refresh();
    }
  }, [resource, refresh]);

  useEffect(() => {
    if (loadedEstateId.current !== estateId) {
      loadedEstateId.current = estateId;
      requestInFlight.current = null;
      setResource(null);
    }
  }, [estateId]);

  return { value: resource, ensure, refresh, set: setResource };
}

/**
 * Reference data of the active estate (EST-018): profile, gates, streets,
 * blocks, service-charge bands and the team. Nothing is requested until a
 * screen calls `ensure()`, and each list is requested once per estate.
 * `invalidate("reference")` on the cache loads again whatever has been
 * loaded; `invalidate("team")` the team alone. The team is readable by
 * estate managers only (`GET /estate/team`); for other roles it stays
 * `null`.
 */
function useEstateState() {
  const { membership } = AuthContext.useContainer();
  const { subscribe } = CacheContext.useContainer();
  const estateId = membership?.estateId;

  const profile = useCachedResource<EstateProfile>(
    getEstateProfileApi,
    estateId,
  );
  const gates = useCachedResource<Gate[]>(getGatesApi, estateId);
  const streets = useCachedResource<Street[]>(getStreetsApi, estateId);
  const blocks = useCachedResource<Block[]>(getBlocksApi, estateId);
  const serviceChargeBands = useCachedResource<ServiceChargeBand[]>(
    getServiceChargeBandsApi,
    estateId,
  );

  const team = useCachedResource<TeamMember[]>(getTeamApi, estateId);

  const refreshGates = gates.refresh;
  const refreshStreets = streets.refresh;
  const refreshBlocks = blocks.refresh;
  const refreshBands = serviceChargeBands.refresh;
  const refreshProfile = profile.refresh;

  /** Loads every list again, after a change made elsewhere. */
  const invalidateReference = useCallback(() => {
    void refreshProfile();
    void refreshGates();
    void refreshStreets();
    void refreshBlocks();
    void refreshBands();
  }, [
    refreshProfile,
    refreshGates,
    refreshStreets,
    refreshBlocks,
    refreshBands,
  ]);

  // Only what a screen has already asked for is loaded again.
  const loadedReference = useRef({
    profile: false,
    gates: false,
    streets: false,
    blocks: false,
    serviceChargeBands: false,
    team: false,
  });
  loadedReference.current = {
    profile: profile.value !== null,
    gates: gates.value !== null,
    streets: streets.value !== null,
    blocks: blocks.value !== null,
    serviceChargeBands: serviceChargeBands.value !== null,
    team: team.value !== null,
  };
  const refreshTeam = team.refresh;

  useEffect(
    () =>
      subscribe(REFERENCE_TAGS, () => {
        const loaded = loadedReference.current;
        if (loaded.profile) {
          void refreshProfile();
        }
        if (loaded.gates) {
          void refreshGates();
        }
        if (loaded.streets) {
          void refreshStreets();
        }
        if (loaded.blocks) {
          void refreshBlocks();
        }
        if (loaded.serviceChargeBands) {
          void refreshBands();
        }
        if (loaded.team) {
          void refreshTeam();
        }
      }),
    [
      subscribe,
      refreshProfile,
      refreshGates,
      refreshStreets,
      refreshBlocks,
      refreshBands,
      refreshTeam,
    ],
  );

  useEffect(
    () =>
      subscribe(TEAM_TAGS, () => {
        if (loadedReference.current.team) {
          void refreshTeam();
        }
      }),
    [subscribe, refreshTeam],
  );

  return {
    profile,
    team,
    gates,
    streets,
    blocks,
    serviceChargeBands,
    invalidateReference,
  };
}

const EstateContext = createContainer(useEstateState);

export default EstateContext;
