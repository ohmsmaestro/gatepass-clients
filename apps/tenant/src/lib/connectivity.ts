/**
 * Whether the phone can reach the platform. The store, the NetInfo wiring
 * and the two-failures-in-ten-seconds heuristic are shared with the
 * landlord app (`@gatepass/mobile-shell`); the tenant app reads them
 * through this module.
 */
export {
  recheckConnectivity,
  useConnectivityStore,
  useConnectivityWiring,
  useIsOnline,
} from "@gatepass/mobile-shell/native";
