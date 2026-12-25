/**
 * SMS maths (EST-020): how many text messages a message is sent as and
 * what that is estimated to cost. The platform bills the real figure
 * (`smsCostKobo`); these are only the composer's estimate.
 */

/** Characters one text message holds, and each part of a longer one. */
export const SINGLE_SMS_CHARACTERS = 160;
export const SMS_PART_CHARACTERS = 153;

/** Text messages a message of this length is sent as; at least one. */
export function smsSegmentCount(messageText: string): number {
  const characterCount = messageText.trim().length;
  if (characterCount <= SINGLE_SMS_CHARACTERS) {
    return 1;
  }
  return Math.ceil(characterCount / SMS_PART_CHARACTERS);
}

/** Recipients × text messages × the platform's unit cost, in kobo. */
export function smsCostEstimateKobo(
  recipientCount: number,
  messageText: string,
  smsUnitCostKobo: number,
): number {
  return recipientCount * smsSegmentCount(messageText) * smsUnitCostKobo;
}
