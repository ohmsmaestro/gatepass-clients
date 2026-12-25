import { copy } from "../../../copy/en";

/** What the binary says about itself (`Constants.expoConfig`). */
export interface BinaryDetails {
  version: string | undefined;
  /** iOS build number or Android version code, when the build sets one. */
  buildNumber: string | undefined;
}

const UNKNOWN_VERSION = "0.0.0";

/** "Gatepass 1.0.0 (build 112)": the footer of Settings (49). */
export function appVersionLine(binary: BinaryDetails): string {
  const version = binary.version ?? UNKNOWN_VERSION;
  return binary.buildNumber
    ? copy.profile.settings.version(version, binary.buildNumber)
    : copy.profile.settings.versionNoBuild(version);
}
