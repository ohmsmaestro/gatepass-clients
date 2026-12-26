import type { Schema } from "@gatepass/api-client";
import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type {
  tenantNavigators,
  TenantRouteName,
} from "../../navigation/route-map";

export type { TenantRouteName };

export type TenantNavigatorName = (typeof tenantNavigators)[number]["name"];

/** Parameters of the routes whose real screens are built. */
type BuiltRouteParameters = {
  SignIn:
    | {
        /** Why the user was sent back here. */
        notice?: "tooManyCodes";
      }
    | undefined;
  NewDeviceOtp: {
    challengeId: string;
    /** Masked by the platform: "+234 803 ••• 7781". */
    destinationMasked: string;
    resendAt: string;
  };
  ResetPassword: { phone?: string } | undefined;
  JoinInvite: { code?: string } | undefined;
  InviteRequestSent: { sentToPhone?: string } | undefined;
  InviteReview:
    | {
        /** Defaults to the invited tenancy in the memberships. */
        inviteId?: string;
        /** Set by `TermsChange` after a suggestion was sent to the landlord. */
        hasPendingSuggestion?: boolean;
      }
    | undefined;
  TenancyLinked: {
    unitLabel: string;
    estateName?: string;
    landlordName: string;
    /** `YYYY-MM-DD`; absent when the platform did not say. */
    nextDueOn?: string;
  };
  TermsChange: { inviteId?: string; proposalId?: string } | undefined;
  /** `LICENCES` is the open-source list, a platform document like the others. */
  LegalDocument: { type: Schema<"AuthLegalDocumentType"> } | undefined;
  NewPass:
    | {
        /** Preselects the pass type. */
        type?: Schema<"TenantPass">["type"];
        /** Prefills the name, e.g. from a recent guest. */
        name?: string;
        /** Edit mode: the pass whose time and note are changed. */
        passId?: string;
      }
    | undefined;
  WhenSheet:
    | {
        /**
         * The pass whose time is changed ("Edit time" on 20). Without it
         * the sheet edits the draft of the New pass sheet (19).
         */
        passId?: string;
      }
    | undefined;
  PassShare: {
    passId: string;
    /** Seconds from opening the New pass sheet to the created pass. */
    createdInSeconds?: number;
  };
  PassDetail: { passId: string; ask?: boolean };
  PassCancelled: {
    passId: string;
    variant?: "pass" | "event";
    /**
     * The code as it read before the pass was revoked; the platform
     * retires it, so the pass no longer carries it.
     */
    gateCode?: string;
  };

  // Staff and event passes (24–26)
  StaffPass:
    | {
        /** The staff pass to manage; none = create. */
        passId?: string;
        /** Create mode: the name and note typed on the New pass sheet. */
        name?: string;
        noteForGate?: string;
      }
    | undefined;
  EventPass:
    | {
        /** The event name and note typed on the New pass sheet. */
        name?: string;
        noteForGate?: string;
      }
    | undefined;
  EventGuestList: undefined;
  EventLive: { passId: string };
  HostRequestSheet: {
    passId: string;
    /** What the guard asks: let the guest in early, or extend an ended pass. */
    kind?: "EARLY" | "EXPIRED";
  };

  // Gate (27, 28) and alerts (29, 57)
  WalkInRequest: { requestId: string };
  VisitLog:
    | {
        /** The pass a past row came from; the log opens as usual. */
        passId?: string;
      }
    | undefined;
  Notifications: undefined;
  NotificationSettings: undefined;

  // Tenancy (31–33)
  Tenancy: undefined;
  AgreementViewer: {
    /** The agreement's file id (`GET /tenant/files/{id}`). */
    fileId: string;
    title?: string;
  };
  TermsAccepted: {
    variant: "accepted" | "counterSent";
    /** The rent now agreed or proposed, in kobo, when known. */
    rentKobo?: number;
    /** `YYYY-MM-DD`: when the new terms start, when known. */
    effectiveFrom?: string;
    landlordName?: string;
    /** How often the rent falls due; yearly when left out. */
    frequency?: "YEARLY" | "QUARTERLY" | "MONTHLY";
  };

  // Bills and paying (34–39)
  Bills: undefined;
  PayRent:
    | {
        /**
         * The bills to pay ("Pay all bills", a bill row). Without it the
         * checkout pays the rent that is due.
         */
        chargeIds?: string[];
      }
    | undefined;
  PaymentAuth: {
    /** "Pay Emeka Okafor", "Pay bills", "Buy power". */
    title: string;
    /** What the PIN authorises, fee included, in kobo. */
    totalKobo: number;
    /** "USSD · GTBank · fee ₦50 included", "Gatepass wallet · balance ₦12,450". */
    methodLine: string;
    method: "USSD" | "WALLET";
    /** The key of the checkout that opened the sheet, so a retry pays once. */
    idempotencyKey: string;
    /** Required for USSD. */
    ussdBankCode?: string;
    /** Bills: the charges being paid. */
    chargeIds?: string[];
    /** Electricity: the meter and the token value in kobo. */
    power?: { meterId: string; amountKobo: number };
  };
  /** Not designed (G-10): "Pay with" for an electricity purchase. */
  PaymentMethodSheet: {
    meterId: string;
    /** Token value in kobo. */
    amountKobo: number;
    /** Convenience fee of the quote, in kobo. */
    feeKobo: number;
  };
  TransferPending: { intentId: string };
  /** Not designed (G-07). */
  UssdPending: { intentId: string };
  PaymentSuccess: { intentId: string };
  PaymentFailed: { intentId: string };

  // History and receipts (40, 41)
  Payments:
    | {
        /** Opens with this filter chosen ("Rent ledger" on 31). */
        kind?: "RENT" | "SERVICE_CHARGE" | "ELECTRICITY";
      }
    | undefined;
  Receipt: { reference: string };

  // Disputes and landlord-recorded payments (42–45)
  Dispute: {
    subjectType: "PAYMENT" | "OFF_APP_PAYMENT";
    /** The payment's id (the receipt's `paymentId`), or the id of the landlord-recorded payment. */
    subjectId: string;
    /** The chip: "Rent · 2026". */
    title: string;
    amountKobo: number;
    /** `GP-RNT-2H7M4C`; a landlord-recorded payment has none. */
    reference?: string;
    /** ISO time or `YYYY-MM-DD` the payment was made or received. */
    paidOn: string;
  };
  DisputeSent: {
    disputeId: string;
    /** Just sent from 42: the back gesture is off and the words are "Report sent". */
    isNew?: boolean;
  };
  ConfirmCash: { offAppPaymentId: string };
  CashConfirmed: {
    amountKobo: number;
    method: "CASH" | "TRANSFER" | "CHEQUE";
    /** What is still owed after this payment, in kobo. */
    balanceAfterKobo: number;
    /** "Rent · instalment 1 of 2". */
    label: string;
  };

  // Electricity (46, 47)
  Power:
    | {
        /** The meter to buy for: the one just saved or picked in the switcher. */
        meterId?: string;
      }
    | undefined;
  /** One of the two is given; a history row only knows the reference. */
  PowerPurchase: { purchaseId?: string; reference?: string };
  AddMeter: undefined;
  /** Not designed (G-11). */
  MeterSwitcherSheet: { selectedMeterId?: string } | undefined;

  // Profile and security (48–56)
  Me: undefined;
  Settings: undefined;
  EditProfile: undefined;
  ProfileSaved: undefined;
  Security:
    | {
        /** Shown once as a toast on arrival. */
        notice?: "pinChanged";
      }
    | undefined;
  ChangePassword: undefined;
  PasswordChanged: {
    /** ISO time of the change. */
    changedAt: string;
    /** Whether "Sign out of other phones" was on. */
    signedOutOthers: boolean;
    /** How many other phones were signed out, when the platform said. */
    signedOutCount?: number;
  };
  ChangePin: undefined;
  ChangePhone: undefined;
  PhoneChanged: {
    /** The new number, E.164. */
    newPhone: string;
  };

  // Household (58, 59)
  Household: undefined;
  MemberSheet: { memberId: string };
  MemberInvited: {
    memberName: string;
    canCreatePasses: boolean;
    getsGateRequests: boolean;
    /** ISO time the invite stops working. */
    expiresAt: string;
  };

  // Privacy (60–63) and support (64–66)
  Privacy: undefined;
  DataExportRequested: undefined;
  DeleteAccount: undefined;
  RefundAccount: undefined;
  AccountDeleted:
    | {
        /** Above zero when the wallet balance is being refunded. */
        walletRefundKobo?: number;
        /** "Zenith Bank •••• 6610". */
        refundAccountLabel?: string;
      }
    | undefined;
  Help: undefined;
  SupportChat:
    | {
        /** Prefilled in the composer, never sent automatically. */
        draft?: string;
      }
    | undefined;
  SignOutSheet: undefined;
  NoHome: undefined;
  ForceUpdate: undefined;
};

/**
 * Typed route names. A route's parameters are `undefined` until its ticket
 * adds the real type to `BuiltRouteParameters` (for example
 * `PassDetail: { passId: string; ask?: boolean }`).
 */
export type TenantRouteParamList = {
  [
    RouteName in Exclude<
      TenantRouteName | TenantNavigatorName,
      keyof BuiltRouteParameters
    >
  ]: object | undefined;
} & BuiltRouteParameters;

export type TenantNavigation = NativeStackNavigationProp<TenantRouteParamList>;

/** `useNavigation` typed with the tenant route names and parameters. */
export function useTenantNavigation(): TenantNavigation {
  return useNavigation<TenantNavigation>();
}

/** `useRoute` typed for one route: `useTenantRoute<"NewDeviceOtp">()`. */
export function useTenantRoute<
  RouteName extends keyof TenantRouteParamList,
>(): RouteProp<TenantRouteParamList, RouteName> {
  return useRoute<RouteProp<TenantRouteParamList, RouteName>>();
}
