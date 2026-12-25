import { RootNavigator } from "./navigation/RootNavigator";

/**
 * The landlord role navigator, exported so a single binary can mount it
 * next to the tenant navigator (landlord ARCHITECTURE ADR-01).
 */
export function LandlordNavigator() {
  return <RootNavigator />;
}
