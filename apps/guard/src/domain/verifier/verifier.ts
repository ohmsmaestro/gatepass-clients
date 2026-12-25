/**
 * Offline pass verifier contract (guard ARCHITECTURE sections 2, 4 and 10).
 * Interfaces only.
 *
 * The verifier is pure TypeScript with no React Native imports and no I/O:
 * time, keys and lookups are parameters, so the same golden vectors run
 * under Node and on the gate phone.
 */

export type PassKind = "GUEST" | "DELIVERY" | "STAFF" | "EVENT";

/** A decoded `GP1.` pass token (base64url + CBOR, Ed25519-signed). */
export interface PassToken {
  formatVersion: "GP1";
  /** Id of the signing key: platform key or a resident device key (`D-…`). */
  keyId: string;
  passId: string;
  estateId: string;
  unitId: string;
  kind: PassKind;
  /** Unix seconds. */
  validFrom: number;
  validUntil: number;
  maximumEntries: number | null;
  /** The signed bytes and the detached signature. */
  signedPayload: Uint8Array;
  signature: Uint8Array;
}

export interface Ed25519Verifier {
  verify(
    signature: Uint8Array,
    message: Uint8Array,
    publicKey: Uint8Array,
  ): boolean;
}

/** Local state of a pass, as synced to the gate phone. */
export interface PassRecord {
  passId: string;
  kind: PassKind;
  unitId: string;
  status: "ACTIVE" | "CANCELLED" | "PAUSED" | "ENDED" | "USED";
  validFrom: number;
  validUntil: number;
  maximumEntries: number | null;
  localUseCount: number;
  visitorName: string | null;
}

export interface WatchlistMatch {
  entryId: string;
  action: "STOP" | "CHECK";
  reason: string;
}

/** Everything the verifier may read. All lookups are synchronous. */
export interface VerifierLookups {
  /** Public key by key id; `null` when unknown or retired. */
  publicKey(keyId: string): Uint8Array | null;
  passById(passId: string): PassRecord | null;
  passByGateCode(gateCode: string): PassRecord | null;
  /** A code that was valid once and has since been retired. */
  retiredPassByGateCode(gateCode: string): PassRecord | null;
  isTombstoned(passId: string): boolean;
  matchWatchlistName(normalizedName: string): WatchlistMatch | null;
}

export interface VerifierContext {
  /** This gate phone's estate. */
  estateId: string;
  /** Trusted now in Unix seconds (`services/clock`). */
  now: number;
  /** True when the device clock cannot be trusted. */
  isClockInDoubt: boolean;
  lookups: VerifierLookups;
  ed25519: Ed25519Verifier;
}

export type Verdict = "ALLOW" | "CHECK" | "DENY";

/** Why the verdict was reached; drives the verdict screen and the gate event. */
export type VerdictReason =
  | "VALID"
  | "EARLY_ARRIVAL"
  | "CLOCK_IN_DOUBT"
  | "WATCHLIST_CHECK"
  | "WATCHLIST_STOP"
  | "EXPIRED"
  | "OUTSIDE_SCHEDULE"
  | "CANCELLED"
  | "ALREADY_USED"
  | "PAUSED"
  | "EVENT_FULL"
  | "UNKNOWN_CODE"
  | "OTHER_ESTATE"
  | "BAD_SIGNATURE"
  | "UNKNOWN_KEY"
  | "MALFORMED";

export interface VerificationResult {
  verdict: Verdict;
  reason: VerdictReason;
  /** The pass, when one was identified. */
  pass: PassRecord | null;
  watchlistMatch: WatchlistMatch | null;
}

export interface PassVerifier {
  /** Decodes a scanned string; `null` when it is not a `GP1.` token. */
  parseToken(scannedText: string): PassToken | null;
  verifyQr(scannedText: string, context: VerifierContext): VerificationResult;
  verifyCode(gateCode: string, context: VerifierContext): VerificationResult;
}
