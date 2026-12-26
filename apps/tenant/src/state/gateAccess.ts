import { create } from "zustand";

interface GateAccessState {
  /** Homes whose estate has paused gate access, as far as the phone last heard. */
  pausedTenancyIds: readonly string[];
}

/**
 * Whether the estate has paused gate access for a home (TEN-219). The
 * source is `access.paused` on `GET /tenant/home` (features/home/hooks/
 * useHome.ts), which sets it on every read of Home. Between two reads it
 * follows `noteGateAccess` (features/passes/offline) from every answer
 * that says so: `suspended` on an open pass, `ACCESS_PAUSED` on a refused pass, the
 * `ACCESS_PAUSED` / `ACCESS_RESUMED` pushes and the live `access.updated`
 * message. Memory only; the copy that outlives the app is in the
 * encrypted offline pass store.
 */
export const useGateAccessStore = create<GateAccessState>()(() => ({
  pausedTenancyIds: [],
}));

export function setGateAccessPaused(
  tenancyId: string,
  isAccessPaused: boolean,
): void {
  const { pausedTenancyIds } = useGateAccessStore.getState();
  const isListed = pausedTenancyIds.includes(tenancyId);
  if (isListed === isAccessPaused) {
    return;
  }
  useGateAccessStore.setState({
    pausedTenancyIds: isAccessPaused
      ? [...pausedTenancyIds, tenancyId]
      : pausedTenancyIds.filter(
          (pausedTenancyId) => pausedTenancyId !== tenancyId,
        ),
  });
}

/** Whether gate access of a home is paused by its estate. */
export function useIsGateAccessPaused(
  tenancyId: string | null | undefined,
): boolean {
  return useGateAccessStore(
    (gateAccess) =>
      tenancyId !== null &&
      tenancyId !== undefined &&
      gateAccess.pausedTenancyIds.includes(tenancyId),
  );
}
