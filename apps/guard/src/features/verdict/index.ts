import { CaptureSheet } from "./screens/CaptureSheet";
import { GuardCheck } from "./screens/GuardCheck";
import { GuardCheckedIn } from "./screens/GuardCheckedIn";
import { GuardDelivery } from "./screens/GuardDelivery";
import { GuardDeny } from "./screens/GuardDeny";
import { GuardEvent } from "./screens/GuardEvent";
import { GuardExpired } from "./screens/GuardExpired";
import { GuardInvalid } from "./screens/GuardInvalid";
import { GuardResult } from "./screens/GuardResult";
import { GuardStaffResult } from "./screens/GuardStaffResult";
import { PlateSheet } from "./screens/PlateSheet";

/** Real screens of this feature, by route name. */
export const verdictScreens = {
  GuardResult,
  GuardCheck,
  GuardDeny,
  GuardDelivery,
  GuardStaffResult,
  GuardEvent,
  GuardExpired,
  GuardInvalid,
  GuardCheckedIn,
  CaptureSheet,
  PlateSheet,
};
