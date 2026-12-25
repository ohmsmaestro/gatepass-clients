import { create } from "zustand";

/** What 63 · Account deleted (AccountDeleted.dc.html) says about the refund. */
export interface AccountDeletedResult {
  /** Above zero when the wallet balance is being refunded. */
  walletRefundKobo: number;
  /** "Zenith Bank •••• 6610", when a refund account was given. */
  refundAccountLabel: string | null;
}

interface AccountDeletedState {
  result: AccountDeletedResult | null;
  show: (result: AccountDeletedResult) => void;
  dismiss: () => void;
}

/**
 * Set when the platform accepted the deletion, just before the local wipe
 * ends the session. While it holds a result the root navigator puts
 * `AccountDeleted` above the sign-in screens. Memory only.
 */
export const useAccountDeletedStore = create<AccountDeletedState>()(
  (setState) => ({
    result: null,
    show(result) {
      setState({ result });
    },
    dismiss() {
      setState({ result: null });
    },
  }),
);
