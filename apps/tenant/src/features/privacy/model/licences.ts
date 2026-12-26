import generatedLicences from "./licences.generated.json";

/** One open-source package the app ships, with the licence it declares. */
export interface LicencedPackage {
  name: string;
  version: string;
  licence: string;
}

/**
 * The open-source packages in this build (TEN-209). The list is written
 * by `scripts/generate-licences.mjs` from the app's dependencies and is
 * part of the bundle, so "Licences" opens without internet.
 */
export const LICENCED_PACKAGES: readonly LicencedPackage[] =
  generatedLicences.packages;
