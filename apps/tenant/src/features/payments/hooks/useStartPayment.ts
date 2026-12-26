import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../../data/keys";
import {
  amountBandOf,
  analytics,
  analyticsMethodOf,
} from "../../../lib/analytics";
import {
  type PaymentMethod,
  useMoneyStateStore,
} from "../../../state/moneyState";
import {
  type PaymentIntent,
  type PowerPurchaseStarted,
  createPayment,
  createPowerPurchase,
} from "../api/paymentsApi";

/** Everything needed to start a payment for bills or for electricity. */
export interface StartPaymentInput {
  method: PaymentMethod;
  /** One key per checkout, so a double tap or a retry pays once. */
  idempotencyKey: string;
  /** Required for wallet and USSD: the token of the PIN just entered. */
  stepUpToken?: string;
  /** Required for USSD. */
  ussdBank?: { code: string; name: string };
  /** Bills: the charges to pay in full. */
  chargeIds?: readonly string[];
  /** Electricity: the meter and the token value in kobo. */
  power?: { meterId: string; amountKobo: number };
}

export interface StartedPayment {
  intent: PaymentIntent;
  /** Set for electricity. */
  purchaseId?: string;
}

/**
 * Starts a payment: `POST /tenant/payments` for bills,
 * `POST /tenant/power/purchases` for electricity. Never optimistic. On the
 * answer the intent is put in the cache for its watcher, the method is
 * remembered for the next checkout and, while money is still awaited, the
 * pending pointer is saved so the payment survives the app being closed.
 */
export function useStartPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    async mutationFn(input: StartPaymentInput): Promise<StartedPayment> {
      const submission = {
        idempotencyKey: input.idempotencyKey,
        stepUpToken: input.stepUpToken,
      };
      if (input.power !== undefined) {
        const started: PowerPurchaseStarted = await createPowerPurchase(
          apiClient,
          {
            ...input.power,
            method: input.method,
            ...(input.ussdBank === undefined
              ? {}
              : { ussdBankCode: input.ussdBank.code }),
          },
          submission,
        );
        return { intent: started.intent, purchaseId: started.purchase.id };
      }
      const intent = await createPayment(
        apiClient,
        {
          chargeIds: [...(input.chargeIds ?? [])],
          method: input.method,
          ...(input.ussdBank === undefined
            ? {}
            : { ussdBankCode: input.ussdBank.code }),
        },
        submission,
      );
      return { intent };
    },
    onSuccess({ intent, purchaseId }, input) {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId === null) {
        return;
      }
      queryClient.setQueryData(queryKeys.payment(tenancyId, intent.id), intent);
      const moneyState = useMoneyStateStore.getState();
      moneyState.rememberPaymentMethod(input.method, input.ussdBank);
      moneyState.noteAttempt({
        intentId: intent.id,
        ...(input.chargeIds === undefined ? {} : { chargeIds: input.chargeIds }),
        ...(input.power === undefined ? {} : { power: input.power }),
      });
      const isPower = input.power !== undefined;
      if (isPower) {
        analytics.track("power_purchase_started", {
          amount_band: amountBandOf(intent.totalKobo),
          method: analyticsMethodOf(input.method),
        });
      } else {
        analytics.track("payment_started", {
          method: analyticsMethodOf(input.method),
          amount_band: amountBandOf(intent.totalKobo),
          bill_count: input.chargeIds?.length,
          includes_service_charge: intent.charges?.some(
            (charge) => charge.kind === "SERVICE_CHARGE",
          ),
        });
      }
      if (
        // A wallet payment settles in the same call: nothing to resume.
        input.method !== "WALLET" &&
        (intent.status === "CREATED" ||
          intent.status === "AWAITING_PAYMENT" ||
          intent.status === "PROCESSING")
      ) {
        moneyState.setPendingPayment({
          tenancyId,
          intentId: intent.id,
          method: input.method,
          totalKobo: intent.totalKobo,
          expiresAt: intent.expiresAt,
          context: isPower ? "POWER" : "BILLS",
          ...(purchaseId === undefined ? {} : { purchaseId }),
        });
      }
      if (isPower && purchaseId !== undefined && intent.status !== "FAILED") {
        // The token view takes over once the money is in.
        moneyState.setPendingPowerPurchase({
          tenancyId,
          purchaseId,
          intentId: intent.id,
        });
      }
    },
  });
}
