import { create } from "zustand";

/** The bank account the wallet balance is refunded to before deletion. */
export interface RefundAccount {
  bankCode: string;
  bankName: string;
  /** Ten digits. Held in memory only, for the one deletion request. */
  accountNumber: string;
}

interface RefundAccountState {
  refundAccount: RefundAccount | null;
  save: (refundAccount: RefundAccount) => void;
  clear: () => void;
}

/**
 * Filled by the refund account screen (G-16) and read by 62 · Delete
 * account (DeleteAccount.dc.html). Never persisted.
 */
export const useRefundAccountStore = create<RefundAccountState>()(
  (setState) => ({
    refundAccount: null,
    save(refundAccount) {
      setState({ refundAccount });
    },
    clear() {
      setState({ refundAccount: null });
    },
  }),
);
