import { finishSetup } from "../../services/enrolment/enrolDevice";
import { environment } from "../env";
import type { GuardRouteName, GuardStackNavigation } from "./routes";

function ownsRoute(
  navigation: GuardStackNavigation,
  routeName: GuardRouteName,
): boolean {
  return navigation.getState().routeNames.includes(routeName);
}

/**
 * Opens 70 · Shift sign-in with a clean history. Inside the sign-in stack
 * that is a reset; from the setup stack it ends the setup, which swaps the
 * stacks (guard ARCHITECTURE section 5.1).
 */
export function goToSignIn(navigation: GuardStackNavigation): void {
  if (ownsRoute(navigation, "GuardLogin")) {
    navigation.reset({ index: 0, routes: [{ name: "GuardLogin" }] });
    return;
  }
  finishSetup();
  if (environment.designPreview) {
    // In design preview every stack is mounted, so nothing swaps by itself.
    navigation.getParent()?.navigate("SignInStack", { screen: "GuardLogin" });
  }
}

/**
 * Opens the first sync after a phone was linked. From the setup stack this
 * is a replace; from the sign-in stack (re-linking) the stacks swap and the
 * setup stack starts on the first sync by itself.
 */
export function goToFirstSync(navigation: GuardStackNavigation): void {
  if (ownsRoute(navigation, "FirstSync")) {
    navigation.reset({ index: 0, routes: [{ name: "FirstSync" }] });
    return;
  }
  if (environment.designPreview) {
    navigation.getParent()?.navigate("SetupStack", { screen: "FirstSync" });
  }
}
