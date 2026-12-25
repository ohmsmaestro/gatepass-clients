import { copy } from "../../../copy/en";
import {
  type Pass,
  passGateCode,
  passGuestFirstName,
  passValidityForMessage,
} from "./passView";

interface ShareContext {
  unitLabel: string;
  estateName: string;
}

/**
 * The text sent with a pass: "Hi Kemi, here is your Gatepass for House 12,
 * Palm Estate. Valid today 2:00 – 6:00 pm. Code 482 913. {link}". Without
 * `includeLink` (SMS for a pass that has no public page yet) the link is
 * left out and the code alone gets the guest in.
 */
export function passShareMessage(
  pass: Pass,
  context: ShareContext,
  now: Date,
  options: { includeLink: boolean } = { includeLink: true },
): string {
  return copy.passes.share.message({
    guestFirstName: passGuestFirstName(pass),
    unitLabel: context.unitLabel,
    estateName: context.estateName,
    validity: passValidityForMessage(pass, now),
    gateCode: passGateCode(pass) ?? "",
    link: options.includeLink ? pass.publicUrl : undefined,
  });
}
