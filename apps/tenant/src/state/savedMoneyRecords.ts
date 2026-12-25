import type { Schema } from "@gatepass/api-client";
import {
  type SecureStorageKey,
  secureStorage,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { create } from "zustand";

type Receipt = Schema<"TenantReceipt">;
type PowerPurchase = Schema<"TenantPowerPurchase">;

/** A receipt the user has opened, kept for reading without internet. */
export interface SavedReceipt {
  tenancyId: string;
  /** Milliseconds since the epoch: when this copy was fetched. */
  savedAt: number;
  receipt: Receipt;
}

/** A delivered electricity purchase with its token, kept for reading without internet. */
export interface SavedPowerToken {
  tenancyId: string;
  savedAt: number;
  purchase: PowerPurchase;
}

const RECEIPT_SLOTS = [
  "savedReceiptSlot0",
  "savedReceiptSlot1",
  "savedReceiptSlot2",
  "savedReceiptSlot3",
  "savedReceiptSlot4",
  "savedReceiptSlot5",
] as const satisfies readonly SecureStorageKey[];

/** One Keychain value holds the tokens; five stay well under its 2 KB. */
const MAXIMUM_SAVED_TOKENS = 5;

interface SavedMoneyRecordsState {
  isHydrated: boolean;
  /** Newest first, at most one per slot. */
  receipts: SavedReceipt[];
  /** Newest first. */
  powerTokens: SavedPowerToken[];
  hydrate: () => Promise<void>;
  saveReceipt: (tenancyId: string, receipt: Receipt) => void;
  savePowerToken: (tenancyId: string, purchase: PowerPurchase) => void;
}

function parseStored<Stored>(storedText: string | null): Stored | null {
  if (storedText === null) {
    return null;
  }
  try {
    return JSON.parse(storedText) as Stored;
  } catch {
    return null;
  }
}

/**
 * "Your receipts and tokens" (30 · No internet): receipts the user has
 * opened and electricity tokens that were delivered stay readable offline.
 *
 * The system design keeps them in the persisted query cache (encrypted
 * MMKV), which the app does not have yet; until it does they live in the
 * Keychain / Keystore, a receipt per slot, and are erased on sign-out.
 * Nothing here is ever logged.
 */
export const useSavedMoneyRecordsStore = create<SavedMoneyRecordsState>()(
  (setState, getState) => ({
    isHydrated: false,
    receipts: [],
    powerTokens: [],

    async hydrate() {
      if (getState().isHydrated) {
        return;
      }
      try {
        const slotTexts = await Promise.all(
          RECEIPT_SLOTS.map((slotKey) => secureStorage.read(slotKey)),
        );
        const receipts = slotTexts
          .map((slotText) => parseStored<SavedReceipt>(slotText))
          .filter((savedReceipt) => savedReceipt !== null)
          .sort((first, second) => second.savedAt - first.savedAt);
        const powerTokens =
          parseStored<SavedPowerToken[]>(
            await secureStorage.read("savedPowerTokens"),
          ) ?? [];
        setState({ receipts, powerTokens, isHydrated: true });
      } catch {
        setState({ isHydrated: true });
      }
    },

    saveReceipt(tenancyId, receipt) {
      const savedReceipt: SavedReceipt = {
        tenancyId,
        savedAt: Date.now(),
        receipt,
      };
      const receipts = [
        savedReceipt,
        ...getState().receipts.filter(
          (existing) => existing.receipt.reference !== receipt.reference,
        ),
      ].slice(0, RECEIPT_SLOTS.length);
      setState({ receipts });
      void Promise.all(
        RECEIPT_SLOTS.map((slotKey, slotPosition) => {
          const slotReceipt = receipts[slotPosition];
          return slotReceipt === undefined
            ? secureStorage.remove(slotKey)
            : secureStorage.write(slotKey, JSON.stringify(slotReceipt));
        }),
      ).catch(() => undefined);
    },

    savePowerToken(tenancyId, purchase) {
      if (purchase.token === null) {
        return;
      }
      const powerTokens = [
        { tenancyId, savedAt: Date.now(), purchase },
        ...getState().powerTokens.filter(
          (existing) => existing.purchase.id !== purchase.id,
        ),
      ].slice(0, MAXIMUM_SAVED_TOKENS);
      setState({ powerTokens });
      void secureStorage
        .write("savedPowerTokens", JSON.stringify(powerTokens))
        .catch(() => undefined);
    },
  }),
);

// Sign-out erases the stored copies; the copies in memory go with them.
useSessionStore.subscribe((session) => {
  if (
    session.status === "signedOut" &&
    useSavedMoneyRecordsStore.getState().isHydrated
  ) {
    useSavedMoneyRecordsStore.setState({
      receipts: [],
      powerTokens: [],
      isHydrated: false,
    });
  }
});

/** The saved copy of a receipt of the active home, if the user has opened it before. */
export function useSavedReceipt(reference: string): SavedReceipt | undefined {
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useSavedMoneyRecordsStore((records) =>
    records.receipts.find(
      (savedReceipt) =>
        savedReceipt.tenancyId === activeTenancyId &&
        savedReceipt.receipt.reference === reference,
    ),
  );
}

/** Whether anything is saved for the active home: the "Your receipts and tokens" row of 30. */
export function useHasSavedMoneyRecords(): boolean {
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useSavedMoneyRecordsStore(
    (records) =>
      records.receipts.some(
        (savedReceipt) => savedReceipt.tenancyId === activeTenancyId,
      ) ||
      records.powerTokens.some(
        (savedToken) => savedToken.tenancyId === activeTenancyId,
      ),
  );
}
