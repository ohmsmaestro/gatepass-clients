/**
 * 46 · Buy power (Power.dc.html) and 47 · Add a meter (AddMeter.dc.html),
 * with the meter switcher sheet. Design copy is verbatim; strings for
 * states the design does not draw come from docs/01-tenant-app/TICKETS.md
 * (TEN-185, TEN-187, TEN-188) and are marked "Not designed".
 */
export const powerCopy = {
  /** DisCo names as the chips of 47 write them. */
  discoShortNames: {
    EKO: "Eko",
    IKEJA: "Ikeja",
    ABUJA: "Abuja",
    IBADAN: "Ibadan",
    PORT_HARCOURT: "Port Harcourt",
  },
  /** "Eko DisCo" */
  discoName: (shortName: string) => `${shortName} DisCo`,
  /** Not designed: the DisCo of a meter that is no longer in the saved list. */
  discoFallbackName: "Your DisCo",
  meterTypes: {
    PREPAID: "Prepaid",
    POSTPAID: "Postpaid",
  },
  /** "96.7 kWh" */
  units: (kilowattHours: string) => `${kilowattHours} kWh`,

  /** 46, state A. */
  buy: {
    title: "Buy power",
    meterCardLabel: "Saved meter",
    /** "PREPAID METER · EKO DISCO" */
    meterEyebrow: (meterType: string, discoName: string) =>
      `${meterType} meter · ${discoName}`.toUpperCase(),
    validated: "Validated",
    /** "ADAEZE OBI · House 12" */
    meterOwnerLine: (customerName: string, unitLabel: string) =>
      `${customerName} · ${unitLabel}`,
    lastUnits: (units: string) => `Last: ${units}`,
    /** Not designed (G-11): what a tap on the meter card does, for screen readers. */
    switchMeterHint: "Opens your saved meters",
    amountHeading: "Amount",
    estimatedUnits: (units: string) => `≈ ${units}`,
    tokenValue: "Token value",
    convenienceFee: "Convenience fee",
    recentTokensHeading: "Recent tokens",
    /** "15 Dec · ₦20,000 · 98.4 kWh" */
    recentTokenDetail: (date: string, amount: string, units: string) =>
      `${date} · ${amount} · ${units}`,
    view: "View",
    /** Not designed: what a screen reader says for a recent token row. */
    recentTokenLabel: (detail: string) => `Token, ${detail}. View`,
    reassurance:
      "If the token is delayed we retry for you, and refund to your wallet if it fails.",
    pay: (total: string) => `Pay ${total}`,
    /** Not designed: the button while the fee is not known. */
    payNoAmount: "Pay",
    /** Not designed. */
    loadingLabel: "Loading your meter",
    /** Not designed (TEN-185). */
    noMeterTitle: "Add your meter to buy power",
    noMeterAction: "Add a meter",
    /** Not designed (TEN-185). */
    postpaidNote: "Postpaid payment isn't available yet",
    /** Not designed (TEN-185). */
    vendingUnavailable: (discoName: string) =>
      `${discoName} vending is down right now. Try again shortly.`,
    /** Not designed: `POWER_AMOUNT_OUT_OF_RANGE`. */
    amountOutOfRange: "This amount can't be bought for this meter right now.",
    /** Not designed: `POWER_AMOUNT_OUT_OF_RANGE` when the platform names the limits. */
    amountOutOfRangeBetween: (minimum: string, maximum: string) =>
      `Choose an amount between ${minimum} and ${maximum}.`,
    /** Not designed: the prices could not be read. */
    quoteFailed: "We couldn't get the fee and units. Try again.",
    /** Not designed (TEN-185). */
    offline: "Payments need internet",
    /** Not designed: load failure of the meters. */
    loadFailedTitle: "We couldn't load your meter",
    /** Not designed: a household member without the "Buy power" permission. */
    notAllowedTitle: "You can't buy power for this home",
    notAllowedBody: "Ask the tenant to let you buy power.",
    /** Not designed: a purchase is still waiting for its token. The words are the heading of state B. */
    pendingBanner: "Your token is on its way",
  },

  /** 46, state B. */
  pending: {
    heading: "Your token is on its way",
    body: (
      discoName: string,
      total: string,
      attempt: number,
      maximumAttempts: number,
    ) =>
      `${discoName} is slow right now. Your ${total} is safe. We're retrying (attempt ${attempt} of ${maximumAttempts}) and will notify you.`,
    paymentLabel: "Payment",
    paymentSuccessful: "Successful",
    tokenLabel: "Token",
    tokenPending: "Pending · retrying",
    ifItFailsLabel: "If it fails",
    refundToWallet: "Refund to wallet",
    goHome: "Go home, notify me",
    /** Not designed: the first seconds after paying, before state B. */
    gettingToken: "Getting your token…",
    /** Not designed: the purchase is not paid yet. */
    awaitingPaymentHeading: "Waiting for your payment",
    awaitingPaymentBody: (total: string) =>
      `Your token comes as soon as we receive your ${total}.`,
    continuePayment: "Continue payment",
    /** Not designed: nothing saved and the read failed. */
    loadFailedTitle: "We couldn't load this purchase",
    loadingLabel: "Loading your purchase",
  },

  /** 46, state C. */
  token: {
    heading: "Your token is ready",
    /** "Delivered in 6 s · saved in history" */
    delivered: (seconds: number) =>
      `Delivered in ${seconds} s · saved in history`,
    /** Not designed: when the delivery time is not known. */
    deliveredNoTime: "Saved in history",
    tokenEyebrow: "20-DIGIT TOKEN",
    /** Not designed: what a screen reader says for the token card. */
    tokenLabel: (spokenToken: string) => `Token: ${spokenToken}`,
    meter: (maskedMeterNumber: string) => `Meter ${maskedMeterNumber}`,
    addMeter: "+ Add meter",
    copy: "Copy",
    copied: "Copied",
    readAloud: "Read aloud",
    share: "Share",
    /** Not designed. */
    copyFailed: "We couldn't copy the token.",
    /** "Ref GP-PWR-3QZ81 · Key it into your meter, then press Enter." */
    footer: (reference: string) =>
      `Ref ${reference} · Key it into your meter, then press Enter.`,
    done: "Done",
    /** Text sent by "Share". */
    shareText: (
      maskedMeterNumber: string,
      token: string,
      units: string,
      reference: string,
    ) =>
      `Electricity token for meter ${maskedMeterNumber}: ${token} (${units}). Ref ${reference}`,
    /** Text sent by "Share" when the meter is no longer saved. */
    shareTextNoMeter: (token: string, units: string, reference: string) =>
      `Electricity token: ${token} (${units}). Ref ${reference}`,
    /** Not designed: the token is shown from this phone while offline. */
    savedCopy: "You're offline. This token is saved on this phone.",
  },

  /** Not designed (TEN-187): the token could not be delivered. */
  refunded: {
    heading: "We couldn't get your token",
    body: (discoName: string, attempts: number, total: string) =>
      `${discoName} didn't respond after ${attempts} tries. ${total} is back in your Gatepass wallet.`,
    tryAgain: "Try again",
    done: "Done",
  },

  /** 47. */
  addMeter: {
    title: "Add a meter",
    intro:
      "We check the meter with your DisCo so tokens never go to the wrong place.",
    discoHeading: "Distribution company",
    typeHeading: "Meter type",
    meterNumberLabel: "Meter number",
    /** "12 Palm Avenue, Lekki · Band A" */
    validatedDetail: (address: string, tariffBand: string) =>
      `${address} · ${tariffBand}`,
    nicknameLabel: "Nickname",
    save: "Save meter",
    /** Not designed (TEN-188). */
    checking: (discoName: string) => `Checking with ${discoName}…`,
    /** Not designed (TEN-188). */
    notFound: (discoName: string) =>
      `We can't find this meter with ${discoName}. Check the number and DisCo.`,
    /** Not designed (TEN-188). */
    unreachable: (discoName: string) =>
      `Can't reach ${discoName} right now. Try again.`,
    /** Not designed (TEN-188). */
    duplicate: "You've already saved this meter.",
  },

  /** Not designed (G-11): the saved meters, opened by the meter card of 46. */
  meterSwitcher: {
    title: "Your meters",
    /** "Prepaid · Eko DisCo" */
    meterDetail: (meterType: string, discoName: string) =>
      `${meterType} · ${discoName}`,
    /** "Home · 0451 2287 9910" */
    nicknamedMeter: (nickname: string, meterNumber: string) =>
      `${nickname} · ${meterNumber}`,
    selectedLabel: "Selected",
    addMeter: "+ Add meter",
    loadingLabel: "Loading your meters",
    retry: "We couldn't load your meters. Tap to try again.",
  },
} as const;
