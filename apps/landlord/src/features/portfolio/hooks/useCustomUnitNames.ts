import { create } from "zustand";

interface CustomUnitNamesState {
  namesByUnitId: Record<string, string>;
  rememberNames: (namesByUnitId: Record<string, string>) => void;
  forgetName: (unitId: string) => void;
}

/**
 * The unit names typed on 113 with "Custom" naming. Memory only. The
 * contract takes a unit's name only with its whole listing
 * (`PUT /landlord/units/{id}/listing`), so the names wait here and
 * pre-fill "Unit name or number" on 116, where each is saved with the
 * unit's details.
 */
const useCustomUnitNamesStore = create<CustomUnitNamesState>()((setState) => ({
  namesByUnitId: {},
  rememberNames(namesByUnitId) {
    setState((state) => ({
      namesByUnitId: { ...state.namesByUnitId, ...namesByUnitId },
    }));
  },
  forgetName(unitId) {
    setState((state) => {
      if (!(unitId in state.namesByUnitId)) {
        return state;
      }
      const remainingNames = { ...state.namesByUnitId };
      delete remainingNames[unitId];
      return { namesByUnitId: remainingNames };
    });
  },
}));

/** Keeps the custom names of a property's new units until 116 saves them. */
export function useRememberCustomUnitNames() {
  return useCustomUnitNamesStore((state) => state.rememberNames);
}

/** Drops a unit's waiting name once its listing carries it. */
export function useForgetCustomUnitName() {
  return useCustomUnitNamesStore((state) => state.forgetName);
}

/** The name typed for this unit on 113, while it has not been saved yet. */
export function useCustomUnitName(unitId: string): string | undefined {
  return useCustomUnitNamesStore((state) => state.namesByUnitId[unitId]);
}
