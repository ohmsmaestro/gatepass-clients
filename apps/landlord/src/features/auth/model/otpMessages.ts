import type { AppError } from "@gatepass/api-client";
import { copy } from "../../../shared/copy/en";
import { generalErrorMessage } from "../../../shared/api/errors";

/**
 * The words under the six boxes for a code the platform refused
 * (TICKETS LND-122). `OTP_ATTEMPTS_EXCEEDED` has no message here: the screen
 * leaves for the start of its flow instead.
 */
export function otpErrorMessage(error: AppError | null): string | undefined {
  if (error === null || error.code === "OTP_ATTEMPTS_EXCEEDED") {
    return undefined;
  }
  if (error.code === "OTP_INVALID") {
    return copy.otp.invalid(error.numberDetail("triesLeft"));
  }
  if (error.code === "OTP_EXPIRED") {
    return copy.otp.expired;
  }
  return generalErrorMessage(error);
}
