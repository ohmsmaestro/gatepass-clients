import * as SecureStore from "expo-secure-store";
import { create } from "zustand";

/** Device key of the landlord profile the user last worked in. */
const ACTIVE_PROFILE_STORAGE_KEY = "gatepass.landlord.activeProfileId";

interface ActiveLandlordProfileState {
  /**
   * The landlord profile chosen on "Which landlord?" or from the estate
   * pill on 137; `null` until the user chooses (SYSTEM_DESIGN section 3.2).
   */
  selectedProfileId: string | null;
  /** True once the stored choice has been read. */
  isRestored: boolean;
  restore: () => Promise<void>;
  select: (landlordProfileId: string) => void;
  /** Sign-out: the next account starts without a choice. */
  clear: () => void;
}

/**
 * The context choice of an account with several landlord profiles or
 * caretaker memberships. Only the profile id is kept on the phone.
 */
export const useActiveLandlordProfileStore =
  create<ActiveLandlordProfileState>()((setState) => ({
    selectedProfileId: null,
    isRestored: false,
    async restore() {
      try {
        const storedProfileId = await SecureStore.getItemAsync(
          ACTIVE_PROFILE_STORAGE_KEY,
        );
        setState({ selectedProfileId: storedProfileId, isRestored: true });
      } catch {
        setState({ isRestored: true });
      }
    },
    select(landlordProfileId) {
      setState({ selectedProfileId: landlordProfileId });
      void SecureStore.setItemAsync(
        ACTIVE_PROFILE_STORAGE_KEY,
        landlordProfileId,
      ).catch(() => undefined);
    },
    clear() {
      setState({ selectedProfileId: null });
      void SecureStore.deleteItemAsync(ACTIVE_PROFILE_STORAGE_KEY).catch(
        () => undefined,
      );
    },
  }));
