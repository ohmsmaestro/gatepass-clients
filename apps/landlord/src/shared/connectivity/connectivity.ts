/**
 * Whether the phone can reach the platform. The store, the NetInfo wiring
 * and the two-failures-in-ten-seconds heuristic are shared with the
 * tenant app (`@gatepass/mobile-shell`); the landlord app reads them
 * through this module.
 */
export {
  recheckConnectivity,
  useConnectivityStore,
  useConnectivityWiring,
  useIsOnline,
} from "@gatepass/mobile-shell/native";
