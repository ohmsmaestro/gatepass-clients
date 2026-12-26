/**
 * Expo config plugin: certificate pinning for the API host, set up from
 * config values only (TEN-117, TEN-217, LND-245). No native code.
 *
 *   Android  writes `res/xml/gatepass_network_security_config.xml` with a
 *            `<pin-set>` for each host and points the application at it
 *            (`android:networkSecurityConfig`). The OS enforces it for
 *            every connection of the app (HTTPS and WSS) from Android 7.
 *   iOS      adds `NSPinnedDomains` to `NSAppTransportSecurity` in
 *            Info.plist. The OS enforces it for URLSession connections
 *            (what React Native's fetch and WebSocket use) from iOS 14;
 *            iOS 15.1 is the oldest version the apps install on.
 *
 * Props (all from the app's `app.config.ts`, which reads them from the
 * build environment; the repository holds no pin):
 *   hosts            host names to pin, e.g. ["api.gatepass.ng"]
 *   pins             base64 SHA-256 hashes of the SubjectPublicKeyInfo of
 *                    the certificates to trust. At least two: the key in
 *                    use and a backup key, so the server certificate can
 *                    be replaced without locking the installed apps out.
 *   identity         "leaf" (default) or "ca": which certificate of the
 *                    chain the pins are of. iOS needs to be told; Android
 *                    accepts a pin of any certificate in the chain.
 *   expiresOn        optional `yyyy-MM-dd`. Android stops enforcing the
 *                    pins after this day (the connection then falls back
 *                    to the normal trust store), so an app that was never
 *                    updated is not locked out for ever. iOS has no such
 *                    setting.
 *
 * With no pins the plugin changes nothing. Pins are part of the native
 * binary: rotating them means a new store build (the runtime version is
 * the native fingerprint, so an over-the-air update cannot carry them).
 */
const fileSystem = require("node:fs");
const path = require("node:path");
const {
  AndroidConfig,
  createRunOncePlugin,
  withAndroidManifest,
  withDangerousMod,
  withInfoPlist,
} = require("expo/config-plugins");

const NETWORK_SECURITY_CONFIG_NAME = "gatepass_network_security_config";
/** A base64 SHA-256 hash: 43 characters and one `=`. */
const PIN_PATTERN = /^[A-Za-z0-9+/]{43}=$/;
const HOST_PATTERN = /^[A-Za-z0-9.-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MINIMUM_PIN_COUNT = 2;

function validatedProps(props) {
  const hosts = props?.hosts ?? [];
  const pins = props?.pins ?? [];
  const identity = props?.identity ?? "leaf";
  const expiresOn = props?.expiresOn;
  if (pins.length === 0) {
    return null;
  }
  if (hosts.length === 0) {
    throw new Error("withCertificatePinning: pins were given without a host.");
  }
  for (const host of hosts) {
    if (!HOST_PATTERN.test(host)) {
      throw new Error(`withCertificatePinning: "${host}" is not a host name.`);
    }
  }
  if (pins.length < MINIMUM_PIN_COUNT) {
    throw new Error(
      "withCertificatePinning: give at least two pins (the key in use and a backup key).",
    );
  }
  for (const pin of pins) {
    if (!PIN_PATTERN.test(pin)) {
      throw new Error(
        "withCertificatePinning: a pin is not a base64 SHA-256 hash (44 characters).",
      );
    }
  }
  if (new Set(pins).size !== pins.length) {
    throw new Error("withCertificatePinning: the same pin was given twice.");
  }
  if (identity !== "leaf" && identity !== "ca") {
    throw new Error('withCertificatePinning: identity is "leaf" or "ca".');
  }
  if (expiresOn !== undefined && !DATE_PATTERN.test(expiresOn)) {
    throw new Error("withCertificatePinning: expiresOn is yyyy-MM-dd.");
  }
  return { hosts, pins, identity, expiresOn };
}

function networkSecurityConfigXml({ hosts, pins, expiresOn }) {
  const expirationAttribute =
    expiresOn === undefined ? "" : ` expiration="${expiresOn}"`;
  const domainLines = hosts
    .map((host) => `        <domain includeSubdomains="false">${host}</domain>`)
    .join("\n");
  const pinLines = pins
    .map((pin) => `            <pin digest="SHA-256">${pin}</pin>`)
    .join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>
<!-- Written by withCertificatePinning (packages/mobile-shell/plugins). Do not edit. -->
<network-security-config>
    <domain-config cleartextTrafficPermitted="false">
${domainLines}
        <pin-set${expirationAttribute}>
${pinLines}
        </pin-set>
    </domain-config>
</network-security-config>
`;
}

const withAndroidPinning = (expoConfig, pinning) => {
  const withConfigFile = withDangerousMod(expoConfig, [
    "android",
    async (modConfig) => {
      const xmlFolder = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app/src/main/res/xml",
      );
      await fileSystem.promises.mkdir(xmlFolder, { recursive: true });
      await fileSystem.promises.writeFile(
        path.join(xmlFolder, `${NETWORK_SECURITY_CONFIG_NAME}.xml`),
        networkSecurityConfigXml(pinning),
      );
      return modConfig;
    },
  ]);
  return withAndroidManifest(withConfigFile, (manifestConfig) => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      manifestConfig.modResults,
    );
    application.$["android:networkSecurityConfig"] =
      `@xml/${NETWORK_SECURITY_CONFIG_NAME}`;
    return manifestConfig;
  });
};

const withIosPinning = (expoConfig, { hosts, pins, identity }) =>
  withInfoPlist(expoConfig, (plistConfig) => {
    const identitiesKey =
      identity === "ca" ? "NSPinnedCAIdentities" : "NSPinnedLeafIdentities";
    const transportSecurity =
      plistConfig.modResults.NSAppTransportSecurity ?? {};
    const pinnedDomains = { ...(transportSecurity.NSPinnedDomains ?? {}) };
    for (const host of hosts) {
      pinnedDomains[host] = {
        NSIncludesSubdomains: false,
        [identitiesKey]: pins.map((pin) => ({ "SPKI-SHA256-BASE64": pin })),
      };
    }
    plistConfig.modResults.NSAppTransportSecurity = {
      ...transportSecurity,
      NSPinnedDomains: pinnedDomains,
    };
    return plistConfig;
  });

const withCertificatePinning = (expoConfig, props) => {
  const pinning = validatedProps(props);
  if (pinning === null) {
    return expoConfig;
  }
  return withIosPinning(withAndroidPinning(expoConfig, pinning), pinning);
};

module.exports = createRunOncePlugin(
  withCertificatePinning,
  "gatepass-certificate-pinning",
  "1.0.0",
);
