import type { LinkingOptions, ParamListBase } from "@react-navigation/native";
import { Linking } from "react-native";
import { openDeepLink } from "./deepLinks";

/**
 * Deep-link and universal-link prefixes (tenant SYSTEM_DESIGN 9.3):
 * `gatepass://…` and the invite link `https://gatepass.ng/i/{code}`.
 */
export const linkingPrefixes = ["gatepass://", "https://gatepass.ng"] as const;

/**
 * Links are not mapped to routes by path here: the navigators are mounted
 * by session state, a link may need a role, a pass link opens a different
 * screen by pass type, and a link that arrives while the app is locked or
 * signed out must wait. So the container only listens: every link the OS
 * hands over goes to `openDeepLink` (deepLinks.ts), which holds it until
 * the user is in and then opens it.
 */
export const linking: LinkingOptions<ParamListBase> = {
  prefixes: [...linkingPrefixes],
  // No path table: `openDeepLink` resolves every link.
  config: { screens: {} },
  async getInitialURL() {
    try {
      const initialLink = await Linking.getInitialURL();
      if (initialLink) {
        // Held: nothing is mounted yet at start-up.
        openDeepLink(initialLink);
      }
    } catch {
      // No link to open.
    }
    // The container starts on its own first route.
    return null;
  },
  subscribe() {
    const subscription = Linking.addEventListener("url", ({ url }) => {
      openDeepLink(url);
    });
    return () => subscription.remove();
  },
};
