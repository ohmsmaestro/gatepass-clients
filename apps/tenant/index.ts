import { registerRootComponent } from "expo";
import { TenantApp } from "./src/app/App";
import { registerPushBackgroundHandlers } from "./src/features/notifications/push/backgroundHandlers";

// Before any screen: "Let in" / "Decline" on a walk-in notification must
// reach the app in a process the OS started for the action alone
// (TEN-159), and the foreground rule must exist for the first push.
registerPushBackgroundHandlers();

registerRootComponent(TenantApp);
