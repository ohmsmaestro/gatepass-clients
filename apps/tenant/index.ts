import { registerRootComponent } from "expo";
import { TenantApp } from "./src/app/App";
import { registerPushBackgroundHandlers } from "./src/features/notifications/push/backgroundHandlers";
import { registerOfflinePassBackgroundUpload } from "./src/features/passes/offline/backgroundUpload";

// Before any screen: "Let in" / "Decline" on a walk-in notification must
// reach the app in a process the OS started for the action alone
// (TEN-159), and the foreground rule must exist for the first push.
registerPushBackgroundHandlers();

// Importing the module defines the upload task, which must exist before
// the OS runs it in a process started for it alone (TEN-153).
void registerOfflinePassBackgroundUpload();

registerRootComponent(TenantApp);
