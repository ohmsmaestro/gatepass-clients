import { plainDeviceStore } from "@gatepass/mobile-shell/native";
import { create } from "zustand";

/** The two roles of the "Resident | Landlord" switch (100, 133). */
export type ChosenRole = "resident" | "landlord";

const CHOSEN_ROLE_STORAGE_KEY = "chosenRole";

interface ChosenRoleState {
  /** `null` until the phone has chosen, and until the stored value is read. */
  role: ChosenRole | null;
  isHydrated: boolean;
  /** Reads the stored choice once; later calls do nothing. */
  hydrate: () => Promise<void>;
  remember: (role: ChosenRole) => void;
}

/**
 * The role last chosen on this phone (TICKETS LND-125), kept in the plain
 * device store: it survives sign-out and identifies nobody. "Resident" is
 * remembered when the switch hands over to the tenant app; "Landlord" when
 * a landlord or caretaker signs in here. The sign-in screen (100) reads it
 * at the next launch.
 */
export const useChosenRoleStore = create<ChosenRoleState>()(
  (setState, getState) => ({
    role: null,
    isHydrated: false,
    async hydrate() {
      if (getState().isHydrated) {
        return;
      }
      const storedRole = await plainDeviceStore()
        .read(CHOSEN_ROLE_STORAGE_KEY)
        .catch(() => null);
      // A choice made while the stored one was being read wins.
      if (!getState().isHydrated) {
        setState({
          isHydrated: true,
          role:
            storedRole === "resident" || storedRole === "landlord"
              ? storedRole
              : null,
        });
      }
    },
    remember(role) {
      setState({ role, isHydrated: true });
      void plainDeviceStore()
        .write(CHOSEN_ROLE_STORAGE_KEY, role)
        .catch(() => undefined);
    },
  }),
);
