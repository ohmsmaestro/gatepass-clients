import { usePreventScreenCapture } from "expo-screen-capture";

/**
 * Blocks screenshots and screen recording for as long as it is mounted:
 * the "New account" card of 133 shows a full account number.
 */
export function ScreenCaptureBlock() {
  usePreventScreenCapture("payout-account-change");
  return null;
}
