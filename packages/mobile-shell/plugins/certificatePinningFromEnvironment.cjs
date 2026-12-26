/**
 * Reads the certificate pins of a build from its environment, for the
 * `withCertificatePinning` plugin beside this file. Called from each
 * app's `app.config.ts`.
 *
 *   GATEPASS_CERTIFICATE_PINS            comma-separated base64 SHA-256
 *                                        SPKI hashes; two or more
 *   GATEPASS_CERTIFICATE_PIN_IDENTITY    `leaf` (default) or `ca`
 *   GATEPASS_CERTIFICATE_PINS_EXPIRE_ON  optional `yyyy-MM-dd` (Android)
 *
 * They are set as EAS environment variables of the `preview` and
 * `production` profiles. Without `GATEPASS_CERTIFICATE_PINS` the answer is
 * `null` and the build is not pinned. A pin is not a secret (it is a hash
 * of a public key), but it is kept out of the repository so a rotation
 * needs no code change.
 */
function certificatePinningFromEnvironment(apiUrl, environmentVariables) {
  const pins = (environmentVariables.GATEPASS_CERTIFICATE_PINS ?? "")
    .split(",")
    .map((pin) => pin.trim())
    .filter((pin) => pin.length > 0);
  if (pins.length === 0) {
    return null;
  }
  const expiresOn =
    environmentVariables.GATEPASS_CERTIFICATE_PINS_EXPIRE_ON?.trim() ||
    undefined;
  return {
    // The API and the live connection (`wss://<host>/ws`) share the host.
    hosts: [new URL(apiUrl).hostname],
    pins,
    identity:
      environmentVariables.GATEPASS_CERTIFICATE_PIN_IDENTITY?.trim() || "leaf",
    ...(expiresOn === undefined ? {} : { expiresOn }),
  };
}

module.exports = { certificatePinningFromEnvironment };
