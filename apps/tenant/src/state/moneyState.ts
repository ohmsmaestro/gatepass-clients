import { useSessionStore } from "@gatepass/mobile-shell";
import {
  encryptedStore,
  readMovingFromSecureStorage,
} from "@gatepass/mobile-shell/native";
import { create } from "zustand";

/** How a payment is made (`TenantCreatePaymentRequest.method`). */
export type PaymentMethod = "BANK_TRANSFER" | "USSD" | "WALLET";

/**
 * A payment that waits for the bank (SYSTEM_DESIGN section 5,
 * `PENDING_PAYMENT`). Ids and amounts only: the account number and the
 * dial string are read again from the platform.
 */
export interface PendingPayment {
  tenancyId: string;
  intentId: string;
  method: PaymentMethod;
  totalKobo: number;
  /** ISO time the account or the dial string stops working. */
  expiresAt: string;
  /** What is being paid: bills (38 / 39 follow) or electricity (the token view follows). */
  context: "BILLS" | "POWER";
  /** The electricity purchase this payment is for. */
  purchaseId?: string;
}

/** An electricity purchase whose token has not arrived yet (`PENDING_POWER_PURCHASE`). */
export interface PendingPowerPurchase {
  tenancyId: string;
  purchaseId: string;
  intentId?: string;
}

interface StoredMoneyState {
  pendingPayment: PendingPayment | null;
  pendingPowerPurchase: PendingPowerPurchase | null;
  /** Preselected on the next checkout ("Last used"). */
  lastPaymentMethod: PaymentMethod | null;
  /** The bank last chosen for USSD. */
  lastUssdBank: { code: string; name: string } | null;
  /** "Join the waitlist" on 34 was tapped (no platform record, gap P-01). */
  hasJoinedWaitlist: boolean;
}

const EMPTY_MONEY_STATE: StoredMoneyState = {
  pendingPayment: null,
  pendingPowerPurchase: null,
  lastPaymentMethod: null,
  lastUssdBank: null,
  hasJoinedWaitlist: false,
};

/**
 * What the last payment was for, so "Pay by bank transfer" on the failure
 * screen can start the same payment again. Kept in memory only: after the
 * app is closed the checkout is the way back.
 */
export interface PaymentAttempt {
  intentId: string;
  chargeIds?: readonly string[];
  power?: { meterId: string; amountKobo: number };
}

interface MoneyState extends StoredMoneyState {
  isHydrated: boolean;
  lastAttempt: PaymentAttempt | null;
  noteAttempt: (attempt: PaymentAttempt) => void;
  /** Reads what the phone kept; called when the signed-in app mounts. */
  hydrate: () => Promise<void>;
  setPendingPayment: (pendingPayment: PendingPayment | null) => void;
  /** Forgets the pending payment when it is this one. */
  clearPendingPayment: (intentId: string) => void;
  setPendingPowerPurchase: (
    pendingPowerPurchase: PendingPowerPurchase | null,
  ) => void;
  clearPendingPowerPurchase: (purchaseId: string) => void;
  rememberPaymentMethod: (
    method: PaymentMethod,
    ussdBank?: { code: string; name: string },
  ) => void;
  joinWaitlist: () => void;
}

function readStoredState(storedText: string | null): StoredMoneyState {
  if (storedText === null) {
    return EMPTY_MONEY_STATE;
  }
  try {
    const storedValue: unknown = JSON.parse(storedText);
    if (typeof storedValue !== "object" || storedValue === null) {
      return EMPTY_MONEY_STATE;
    }
    return { ...EMPTY_MONEY_STATE, ...storedValue };
  } catch {
    return EMPTY_MONEY_STATE;
  }
}

/**
 * Pointers to the payment and the electricity purchase that are under way,
 * so that leaving the screen or the app being killed loses nothing: the
 * "Payment in progress" banner on Home and Bills reopens the right screen.
 * Also the last payment method and the waitlist note.
 *
 * Kept in the encrypted MMKV `session` store (ADR-02); what an earlier
 * build kept in the Keychain / Keystore is moved over on first read.
 * Deleted on sign-out with the rest of the wipe.
 */
const sessionStore = encryptedStore("session");
const MONEY_STATE_KEY = "tenantMoneyState";

export const useMoneyStateStore = create<MoneyState>()((setState, getState) => {
  function persist(changes: Partial<StoredMoneyState>): void {
    setState(changes);
    const currentState = getState();
    const storedState: StoredMoneyState = {
      pendingPayment: currentState.pendingPayment,
      pendingPowerPurchase: currentState.pendingPowerPurchase,
      lastPaymentMethod: currentState.lastPaymentMethod,
      lastUssdBank: currentState.lastUssdBank,
      hasJoinedWaitlist: currentState.hasJoinedWaitlist,
    };
    void sessionStore
      .write(MONEY_STATE_KEY, JSON.stringify(storedState))
      .catch(() => undefined);
  }

  return {
    ...EMPTY_MONEY_STATE,
    isHydrated: false,
    lastAttempt: null,

    noteAttempt(attempt) {
      setState({ lastAttempt: attempt });
    },

    async hydrate() {
      if (getState().isHydrated) {
        return;
      }
      let storedText: string | null = null;
      try {
        storedText = await readMovingFromSecureStorage(
          sessionStore,
          MONEY_STATE_KEY,
          MONEY_STATE_KEY,
        );
      } catch {
        // Unreadable storage: start with nothing pending.
      }
      setState({ ...readStoredState(storedText), isHydrated: true });
    },

    setPendingPayment(pendingPayment) {
      persist({ pendingPayment });
    },

    clearPendingPayment(intentId) {
      if (getState().pendingPayment?.intentId === intentId) {
        persist({ pendingPayment: null });
      }
    },

    setPendingPowerPurchase(pendingPowerPurchase) {
      persist({ pendingPowerPurchase });
    },

    clearPendingPowerPurchase(purchaseId) {
      if (getState().pendingPowerPurchase?.purchaseId === purchaseId) {
        persist({ pendingPowerPurchase: null });
      }
    },

    rememberPaymentMethod(method, ussdBank) {
      persist(
        ussdBank === undefined
          ? { lastPaymentMethod: method }
          : { lastPaymentMethod: method, lastUssdBank: ussdBank },
      );
    },

    joinWaitlist() {
      persist({ hasJoinedWaitlist: true });
    },
  };
});

// Sign-out deletes the stored copy (the storage wipe); the copy in
// memory goes with it, so the next account starts clean.
useSessionStore.subscribe((session) => {
  if (session.status === "signedOut" && useMoneyStateStore.getState().isHydrated) {
    useMoneyStateStore.setState({
      ...EMPTY_MONEY_STATE,
      isHydrated: false,
      lastAttempt: null,
    });
  }
});

/** The payment under way in the active home, if any. */
export function usePendingPayment(): PendingPayment | null {
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const pendingPayment = useMoneyStateStore(
    (moneyState) => moneyState.pendingPayment,
  );
  return pendingPayment !== null && pendingPayment.tenancyId === activeTenancyId
    ? pendingPayment
    : null;
}

/** The electricity purchase under way in the active home, if any. */
export function usePendingPowerPurchase(): PendingPowerPurchase | null {
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const pendingPowerPurchase = useMoneyStateStore(
    (moneyState) => moneyState.pendingPowerPurchase,
  );
  return pendingPowerPurchase !== null &&
    pendingPowerPurchase.tenancyId === activeTenancyId
    ? pendingPowerPurchase
    : null;
}
