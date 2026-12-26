import type { GatepassApiClient } from "@gatepass/api-client";
import type { SecureStorageKey } from "@gatepass/mobile-shell";
import {
  encryptedStore,
  readMovingFromSecureStorage,
} from "@gatepass/mobile-shell/native";
import * as Crypto from "expo-crypto";
import { create } from "zustand";
import { copy } from "../../../copy/en";
import { analytics } from "../../../lib/analytics";
import { canSignPassesOnThisDevice } from "../../../lib/deviceIntegrity";
import { hasServerClockOffset, serverNow } from "../../../lib/serverClock";
import {
  setGateAccessPaused,
  useGateAccessStore,
} from "../../../state/gateAccess";
import {
  type OfflinePassItem,
  type PassOptions,
  uploadOfflinePasses,
} from "../api/passesApi";
import type { PassFormValues } from "../model/passForm";
import type { Pass } from "../model/passView";
import { deliveryWindow, startOfWindow } from "../model/passWindow";
import {
  destroyDevicePassKey,
  ensureDevicePassKey,
  readDevicePassKeyStatus,
  signWithDevicePassKey,
} from "./devicePassKey";
import { buildPassToken } from "./passToken";

/**
 * Offline pass creation (TEN-153; SYSTEM_DESIGN sections 4.4, 7.2 and 8;
 * platform SYSTEM_DESIGN section 9).
 *
 * While the phone is online, `GET /tenant/pass-options` hands it a pool of
 * reserved gate codes and the claims of the home (estate code, unit, host
 * name). Without internet the phone takes the next code, writes the pass
 * token itself, signs it with the device pass key and keeps the pass in a
 * queue. On reconnect the queue goes to `POST /tenant/passes/offline-batch`
 * in one call; an accepted pass is replaced by the platform's, a refused
 * one stays as a red row until the user removes it.
 *
 * Storage: the queue, the reserved codes and the claims are kept in the
 * encrypted MMKV `offline` store (ADR-02), one queue item per slot; the
 * key of the store stays in the Keychain / Keystore. What an earlier
 * build kept in the Keychain / Keystore itself is moved over on first
 * read. The store is deleted with the rest of the wipe on sign-out.
 *
 * Not built: the background task that uploads while the app is closed,
 * and the sign-out warning for passes that have not synced (66).
 */
export const IS_OFFLINE_PASS_CREATION_AVAILABLE = true;

/** The most passes that may wait at once; also the size of the code pool. */
export const MAXIMUM_WAITING_PASSES = 10;
/** A phone may sign a pass of at most this long. */
export const LONGEST_OFFLINE_PASS_HOURS = 24;

/** Queue slots and the signing context live here. */
const offlineStore = encryptedStore("offline");
const CONTEXT_KEY = "offlinePassContext" satisfies SecureStorageKey;

const MILLISECONDS_PER_SECOND = 1000;
const LONGEST_OFFLINE_PASS_MILLISECONDS =
  LONGEST_OFFLINE_PASS_HOURS * 60 * 60 * MILLISECONDS_PER_SECOND;

const QUEUE_SLOTS: readonly SecureStorageKey[] = [
  "offlinePassSlot0",
  "offlinePassSlot1",
  "offlinePassSlot2",
  "offlinePassSlot3",
  "offlinePassSlot4",
  "offlinePassSlot5",
  "offlinePassSlot6",
  "offlinePassSlot7",
  "offlinePassSlot8",
  "offlinePassSlot9",
];

/** One pass made offline and not yet stored by the platform (SYSTEM_DESIGN 7.2). */
export interface OfflinePassQueueItem {
  /** Client UUID used as the pass id and as the per-item idempotency key. */
  clientRef: string;
  /** The home the pass was made for. */
  tenancyId: string;
  type: "GUEST" | "DELIVERY";
  guestName: string | null;
  company: string | null;
  partySize: number;
  /** ISO-8601, whole seconds: the token carries epoch seconds. */
  validFrom: string;
  validUntil: string;
  /** Not in the token; it travels with the upload. */
  noteForGate: string | null;
  gateCode: string;
  signedToken: string;
  createdAt: string;
  /** For drawing the pass before the platform has it. */
  hostName: string;
  estateName: string;
  state: "WAITING" | "UPLOADING" | "REJECTED";
  /** The platform's error code and sentence, when `state` is `REJECTED`. */
  rejectionCode?: string;
  rejectionMessage?: string;
}

/** What the phone needs to sign a pass for one home without internet. */
export interface OfflinePassContext {
  tenancyId: string;
  signing: NonNullable<PassOptions["signing"]>;
  reservedGateCodes: NonNullable<PassOptions["reservedGateCodes"]>;
  /**
   * The estate has paused gate access for the home, as far as the phone
   * last heard (`suspended` on a pass, `ACCESS_PAUSED` on a refused pass
   * or in a push). The form data does not say, so it is kept from those.
   */
  isAccessPaused?: boolean;
}

/** Why a pass cannot be signed on the phone right now. */
export type OfflinePassProblem =
  | "TYPE_NEEDS_INTERNET"
  | "TOO_LONG"
  | "QUEUE_FULL"
  | "NO_CODES"
  | "NOT_PREPARED"
  | "KEY_EXPIRED"
  | "CLOCK_UNKNOWN"
  | "WINDOW_OVER"
  | "ACCESS_PAUSED"
  /** The phone looks rooted or jailbroken: it signs nothing (TEN-217). */
  | "DEVICE_COMPROMISED";

interface OfflinePassState {
  /** False until the stored queue was read after app start. */
  isLoaded: boolean;
  items: readonly OfflinePassQueueItem[];
  context: OfflinePassContext | null;
}

export const useOfflinePassStore = create<OfflinePassState>()(() => ({
  isLoaded: false,
  items: [],
  context: null,
}));

function isQueueItem(value: unknown): value is OfflinePassQueueItem {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<OfflinePassQueueItem>;
  return (
    typeof candidate.clientRef === "string" &&
    typeof candidate.tenancyId === "string" &&
    (candidate.type === "GUEST" || candidate.type === "DELIVERY") &&
    typeof candidate.validFrom === "string" &&
    typeof candidate.validUntil === "string" &&
    typeof candidate.gateCode === "string" &&
    typeof candidate.signedToken === "string" &&
    (candidate.state === "WAITING" ||
      candidate.state === "UPLOADING" ||
      candidate.state === "REJECTED")
  );
}

function isContext(value: unknown): value is OfflinePassContext {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Partial<OfflinePassContext>;
  return (
    typeof candidate.tenancyId === "string" &&
    typeof candidate.signing === "object" &&
    candidate.signing !== null &&
    Array.isArray(candidate.reservedGateCodes)
  );
}

function parseStored(storedText: string | null): unknown {
  if (storedText === null) {
    return null;
  }
  try {
    return JSON.parse(storedText) as unknown;
  } catch {
    return null;
  }
}

async function persistQueue(
  items: readonly OfflinePassQueueItem[],
): Promise<void> {
  await Promise.all(
    QUEUE_SLOTS.map((slot, slotPosition) => {
      const item = items[slotPosition];
      if (item === undefined) {
        return offlineStore.remove(slot);
      }
      // An upload in flight is a waiting pass to the next app start.
      const storedItem: OfflinePassQueueItem =
        item.state === "UPLOADING" ? { ...item, state: "WAITING" } : item;
      return offlineStore.write(slot, JSON.stringify(storedItem));
    }),
  );
}

async function persistContext(
  context: OfflinePassContext | null,
): Promise<void> {
  if (context === null) {
    await offlineStore.remove(CONTEXT_KEY);
  } else {
    await offlineStore.write(CONTEXT_KEY, JSON.stringify(context));
  }
}

async function setItems(items: readonly OfflinePassQueueItem[]): Promise<void> {
  useOfflinePassStore.setState({ items });
  await persistQueue(items);
}

/**
 * Reads the stored queue and signing context into memory. Called once
 * when the signed-in app starts; safe to call again.
 */
export async function loadOfflinePasses(): Promise<void> {
  if (useOfflinePassStore.getState().isLoaded) {
    return;
  }
  const [storedContext, ...storedItems] = await Promise.all([
    readMovingFromSecureStorage(offlineStore, CONTEXT_KEY, CONTEXT_KEY),
    ...QUEUE_SLOTS.map((slot) =>
      readMovingFromSecureStorage(offlineStore, slot, slot),
    ),
  ]);
  const items = storedItems.map(parseStored).filter(isQueueItem);
  const context = parseStored(storedContext ?? null);
  // A context that arrived from the platform meanwhile is newer than the stored one.
  useOfflinePassStore.setState((current) => ({
    isLoaded: true,
    items: current.items.length > 0 ? current.items : items,
    context: current.context ?? (isContext(context) ? context : null),
  }));
  const loadedContext = useOfflinePassStore.getState().context;
  if (loadedContext?.isAccessPaused === true) {
    // What the phone knew before it was closed: the red banner of TEN-219.
    setGateAccessPaused(loadedContext.tenancyId, true);
  }
}

/** Empties the memory copy after sign-out; the secure store is cleared by the session. */
export function forgetOfflinePasses(): void {
  useOfflinePassStore.setState({ isLoaded: false, items: [], context: null });
  useGateAccessStore.setState({ pausedTenancyIds: [] });
}

/**
 * Keeps what `GET /tenant/pass-options` said about signing: the reserved
 * gate codes and the claims of the home. An answer without them (the phone
 * has no registered pass key, or the home may not issue passes) forgets
 * what was kept for that home.
 */
export async function rememberOfflinePassContext(
  tenancyId: string,
  passOptions: PassOptions,
): Promise<void> {
  const currentContext = useOfflinePassStore.getState().context;
  if (passOptions.reservedGateCodes && passOptions.signing) {
    const context: OfflinePassContext = {
      tenancyId,
      signing: passOptions.signing,
      reservedGateCodes: passOptions.reservedGateCodes,
      // The form data does not say whether access is paused: what the
      // phone knew about this home stays.
      ...(currentContext?.tenancyId === tenancyId &&
      currentContext.isAccessPaused === true
        ? { isAccessPaused: true }
        : {}),
    };
    useOfflinePassStore.setState({ context });
    await persistContext(context);
  } else if (currentContext?.tenancyId === tenancyId) {
    useOfflinePassStore.setState({ context: null });
    await persistContext(null);
  }
}

/**
 * Keeps whether the estate has paused gate access for a home, so that a
 * pass is not signed offline for a gate that will refuse it. Told by
 * every answer that says so: `suspended` on the home's open passes,
 * `ACCESS_PAUSED` on a refused pass, and the `ACCESS_PAUSED` /
 * `ACCESS_RESUMED` pushes.
 */
export async function noteGateAccess(
  tenancyId: string,
  isAccessPaused: boolean,
): Promise<void> {
  // The banner on Home and Passes reads this (state/gateAccess.ts); it is
  // kept for every home, with or without a signing context.
  setGateAccessPaused(tenancyId, isAccessPaused);
  await loadOfflinePasses();
  const currentContext = useOfflinePassStore.getState().context;
  if (
    currentContext === null ||
    currentContext.tenancyId !== tenancyId ||
    (currentContext.isAccessPaused === true) === isAccessPaused
  ) {
    return;
  }
  const context: OfflinePassContext = { ...currentContext, isAccessPaused };
  useOfflinePassStore.setState({ context });
  await persistContext(context);
}

/** Statuses in which a pass can still be used, so its `suspended` flag is current. */
const OPEN_PASS_STATUSES: ReadonlySet<string> = new Set([
  "SCHEDULED",
  "ACTIVE",
  "PAUSED",
]);

/** `noteGateAccess` from passes just read: any open pass says whether access is paused. */
export async function noteGateAccessFromPasses(
  tenancyId: string,
  passes: readonly Pick<Pass, "status" | "suspended">[],
): Promise<void> {
  const openPasses = passes.filter((pass) =>
    OPEN_PASS_STATUSES.has(pass.status),
  );
  if (openPasses.length > 0) {
    await noteGateAccess(
      tenancyId,
      openPasses.some((pass) => pass.suspended),
    );
  }
}

/** The passes of a home that have not synced, oldest first. */
export function useOfflinePassQueue(
  tenancyId?: string | null,
): readonly OfflinePassQueueItem[] {
  const items = useOfflinePassStore((offlinePasses) => offlinePasses.items);
  return tenancyId === undefined || tenancyId === null
    ? items
    : items.filter((item) => item.tenancyId === tenancyId);
}

/** One queued pass by its client id, or `undefined` once it synced or was removed. */
export function useOfflinePass(
  clientRef: string | undefined,
): OfflinePassQueueItem | undefined {
  return useOfflinePassStore((offlinePasses) =>
    offlinePasses.items.find((item) => item.clientRef === clientRef),
  );
}

/** The reserved codes of a home that no waiting pass has taken and that are still held. */
function freeGateCodes(
  context: OfflinePassContext,
  items: readonly OfflinePassQueueItem[],
  now: Date,
): string[] {
  const takenCodes = new Set(items.map((item) => item.gateCode));
  return context.reservedGateCodes
    .filter(
      (reservedCode) =>
        !takenCodes.has(reservedCode.gateCode) &&
        Date.parse(reservedCode.expiresAt) > now.getTime(),
    )
    .map((reservedCode) => reservedCode.gateCode);
}

/** The window a pass of the sheet would get, in whole seconds. */
function windowOf(
  values: PassFormValues,
  now: Date,
): { validFrom: Date; validUntil: Date } {
  const window =
    values.type === "DELIVERY"
      ? deliveryWindow(now, values.deliveryWindowMinutes)
      : values.window;
  const wholeSeconds = (date: Date) =>
    new Date(
      Math.floor(date.getTime() / MILLISECONDS_PER_SECOND) *
        MILLISECONDS_PER_SECOND,
    );
  return {
    validFrom: wholeSeconds(startOfWindow(window, now)),
    validUntil: wholeSeconds(window.validUntil),
  };
}

/**
 * The limits a phone checks before it signs (SYSTEM_DESIGN 4.4): guest or
 * delivery only, at most 24 hours, at most 10 waiting, a reserved code
 * left, a registered key that has not expired, and a known clock.
 * Answers the first limit in the way, or `null` when the pass can be signed.
 */
export async function offlinePassProblem(
  values: PassFormValues,
  tenancyId: string,
): Promise<OfflinePassProblem | null> {
  if (values.type !== "GUEST" && values.type !== "DELIVERY") {
    return "TYPE_NEEDS_INTERNET";
  }
  if (!(await canSignPassesOnThisDevice())) {
    return "DEVICE_COMPROMISED";
  }
  await loadOfflinePasses();
  const { items, context } = useOfflinePassStore.getState();
  if (!hasServerClockOffset()) {
    return "CLOCK_UNKNOWN";
  }
  const now = serverNow();
  const keyStatus = await readDevicePassKeyStatus();
  if (
    keyStatus === null ||
    context === null ||
    context.tenancyId !== tenancyId
  ) {
    return "NOT_PREPARED";
  }
  if (Date.parse(keyStatus.validUntil) <= now.getTime()) {
    return "KEY_EXPIRED";
  }
  if (context.isAccessPaused === true) {
    return "ACCESS_PAUSED";
  }
  const window = windowOf(values, now);
  if (window.validUntil.getTime() <= now.getTime()) {
    return "WINDOW_OVER";
  }
  if (
    window.validUntil.getTime() - window.validFrom.getTime() >
    LONGEST_OFFLINE_PASS_MILLISECONDS
  ) {
    return "TOO_LONG";
  }
  const waitingCount = items.filter((item) => item.state !== "REJECTED").length;
  if (
    waitingCount >= MAXIMUM_WAITING_PASSES ||
    items.length >= QUEUE_SLOTS.length
  ) {
    return "QUEUE_FULL";
  }
  if (freeGateCodes(context, items, now).length === 0) {
    return "NO_CODES";
  }
  return null;
}

/** The sentence for a limit, as the tickets word it (TEN-147, TEN-153). */
export function offlinePassProblemMessage(problem: OfflinePassProblem): string {
  const offlineCopy = copy.passes.offline;
  switch (problem) {
    case "TYPE_NEEDS_INTERNET":
      return offlineCopy.typeNeedsInternet;
    case "TOO_LONG":
      return offlineCopy.tooLong;
    case "QUEUE_FULL":
    case "NO_CODES":
      return offlineCopy.noCodesLeft;
    case "NOT_PREPARED":
    case "KEY_EXPIRED":
      return offlineCopy.connectOnce;
    case "CLOCK_UNKNOWN":
      return offlineCopy.checkClock;
    case "WINDOW_OVER":
      return copy.passes.whenSheet.endInPast;
    case "ACCESS_PAUSED":
      return copy.passes.newPass.accessPausedNoHome;
    case "DEVICE_COMPROMISED":
      return copy.deviceIntegrity.offlinePassesOff;
  }
}

/** Thrown by `createOfflinePass` when a limit is in the way. */
export class OfflinePassRefused extends Error {
  readonly problem: OfflinePassProblem;

  constructor(problem: OfflinePassProblem) {
    super(offlinePassProblemMessage(problem));
    this.name = "OfflinePassRefused";
    this.problem = problem;
  }
}

/** The platform's first name of a guest: up to the first space. */
function tokenFirstName(guestName: string | null): string | null {
  if (guestName === null) {
    return null;
  }
  const trimmedName = guestName.trim();
  if (trimmedName.length === 0) {
    return null;
  }
  const spacePosition = trimmedName.indexOf(" ");
  return spacePosition < 0 ? trimmedName : trimmedName.slice(0, spacePosition);
}

/**
 * Makes a pass without internet: checks the limits, takes the next
 * reserved gate code, writes and signs the token with the device pass key
 * and stores the pass as `WAITING`. The answer is ready to draw: it has
 * the code and the token of the QR.
 *
 * @throws OfflinePassRefused when a limit is in the way
 */
export async function createOfflinePass(
  values: PassFormValues,
  home: { tenancyId: string; estateName: string },
): Promise<OfflinePassQueueItem> {
  const problem = await offlinePassProblem(values, home.tenancyId);
  if (problem !== null) {
    throw new OfflinePassRefused(problem);
  }
  const { items, context } = useOfflinePassStore.getState();
  const keyStatus = await readDevicePassKeyStatus();
  if (context === null || keyStatus === null) {
    throw new OfflinePassRefused("NOT_PREPARED");
  }
  const now = serverNow();
  const gateCode = freeGateCodes(context, items, now)[0];
  if (gateCode === undefined) {
    throw new OfflinePassRefused("NO_CODES");
  }
  const window = windowOf(values, now);
  const trimmedName = values.name.trim();
  const trimmedNote = values.noteForGate.trim();
  const guestName = values.type === "GUEST" && trimmedName ? trimmedName : null;
  const company =
    values.type === "DELIVERY" && trimmedName ? trimmedName : null;
  const clientRef = Crypto.randomUUID();
  const signedToken = await buildPassToken(
    {
      keyIdentifier: keyStatus.keyIdentifier,
      passId: clientRef,
      estateCode: context.signing.estateCode,
      unitId: context.signing.unitId,
      unitLabel: context.signing.unitLabel,
      typeCode: values.type === "DELIVERY" ? "D" : "G",
      validFromEpochSecond:
        window.validFrom.getTime() / MILLISECONDS_PER_SECOND,
      validUntilEpochSecond:
        window.validUntil.getTime() / MILLISECONDS_PER_SECOND,
      partySize: values.partySize,
      guestFirstName: tokenFirstName(guestName),
      hostName: context.signing.hostName,
      gateCode,
    },
    signWithDevicePassKey,
  );
  const item: OfflinePassQueueItem = {
    clientRef,
    tenancyId: home.tenancyId,
    type: values.type === "DELIVERY" ? "DELIVERY" : "GUEST",
    guestName,
    company,
    partySize: values.partySize,
    validFrom: window.validFrom.toISOString(),
    validUntil: window.validUntil.toISOString(),
    noteForGate: trimmedNote.length > 0 ? trimmedNote : null,
    gateCode,
    signedToken,
    createdAt: now.toISOString(),
    hostName: context.signing.hostName,
    estateName: home.estateName,
    state: "WAITING",
  };
  await setItems([...items, item]);
  analytics.track("pass_created", {
    type: item.type,
    source: "offline",
    party_size: item.partySize,
    offline: true,
  });
  return item;
}

async function forgetGateCodes(gateCodes: readonly string[]): Promise<void> {
  const { context } = useOfflinePassStore.getState();
  if (context === null || gateCodes.length === 0) {
    return;
  }
  const spentCodes = new Set(gateCodes);
  const remainingContext: OfflinePassContext = {
    ...context,
    reservedGateCodes: context.reservedGateCodes.filter(
      (reservedCode) => !spentCodes.has(reservedCode.gateCode),
    ),
  };
  useOfflinePassStore.setState({ context: remainingContext });
  await persistContext(remainingContext);
}

/** "Remove" on a refused pass (or a waiting one the user gives up on). */
export async function removeOfflinePass(clientRef: string): Promise<void> {
  await setItems(
    useOfflinePassStore
      .getState()
      .items.filter((item) => item.clientRef !== clientRef),
  );
}

/**
 * The user has left a home (removed from the household, or the tenancy
 * ended): nothing that could still sign or upload a pass for it stays on
 * the phone (TEN-153). The passes waiting for that home are dropped, its
 * signing claims and reserved gate codes are forgotten, and the device
 * pass key is destroyed; a home the user still has gets a new key at the
 * next registration (`ensureDevicePassKey`).
 */
export async function destroyOfflinePassMaterial(
  tenancyId: string,
): Promise<void> {
  // The stored queue may not have been read yet (loss noticed at start-up).
  await loadOfflinePasses().catch(() => undefined);
  const { items, context } = useOfflinePassStore.getState();
  const remainingItems = items.filter((item) => item.tenancyId !== tenancyId);
  if (context?.tenancyId === tenancyId) {
    useOfflinePassStore.setState({ context: null });
  }
  await Promise.all([
    destroyDevicePassKey(),
    remainingItems.length === items.length
      ? Promise.resolve()
      : setItems(remainingItems),
    context?.tenancyId === tenancyId ? persistContext(null) : Promise.resolve(),
  ]);
}

function uploadItemOf(item: OfflinePassQueueItem): OfflinePassItem {
  return {
    type: item.type,
    partySize: item.partySize,
    validFrom: item.validFrom,
    validUntil: item.validUntil,
    ...(item.guestName === null ? {} : { guestName: item.guestName }),
    ...(item.company === null ? {} : { company: item.company }),
    ...(item.noteForGate === null ? {} : { noteForGate: item.noteForGate }),
    clientRef: item.clientRef,
    signedToken: item.signedToken,
    gateCode: item.gateCode,
  };
}

/** What one upload of the queue did. */
export interface OfflinePassSyncOutcome {
  /** The passes the platform stored, as it answers them. */
  accepted: Pass[];
  /** The passes it refused; they stay in the queue as `REJECTED`. */
  rejected: OfflinePassQueueItem[];
}

/** Whole minutes since a pass was made offline, for `offline_pass_synced`. */
function minutesSince(createdAt: string): number | undefined {
  const createdTime = Date.parse(createdAt);
  return Number.isFinite(createdTime)
    ? Math.max(0, Math.round((serverNow().getTime() - createdTime) / 60_000))
    : undefined;
}

/** Codes that mean the platform no longer trusts this phone's key. */
const KEY_TROUBLE_CODES: ReadonlySet<string> = new Set([
  "PASS_SIGNATURE_INVALID",
]);

/**
 * Uploads the waiting passes of a home in one `POST
 * /tenant/passes/offline-batch`. An accepted pass leaves the queue; a
 * refused one stays as `REJECTED` with the platform's sentence. When the
 * request itself fails every pass goes back to `WAITING` and the error is
 * thrown, so the caller can retry with backoff. A refusal about the
 * signature registers the device key again.
 */
export async function syncOfflinePasses(
  apiClient: GatepassApiClient,
  tenancyId: string,
): Promise<OfflinePassSyncOutcome> {
  await loadOfflinePasses();
  const waitingItems = useOfflinePassStore
    .getState()
    .items.filter(
      (item) => item.tenancyId === tenancyId && item.state === "WAITING",
    );
  if (waitingItems.length === 0) {
    return { accepted: [], rejected: [] };
  }
  const uploadingRefs = new Set(waitingItems.map((item) => item.clientRef));
  const withState = (
    state: OfflinePassQueueItem["state"],
  ): OfflinePassQueueItem[] =>
    useOfflinePassStore
      .getState()
      .items.map((item) =>
        uploadingRefs.has(item.clientRef) ? { ...item, state } : item,
      );
  useOfflinePassStore.setState({ items: withState("UPLOADING") });

  let results;
  try {
    results = await uploadOfflinePasses(
      apiClient,
      waitingItems.map(uploadItemOf),
    );
  } catch (thrownValue) {
    useOfflinePassStore.setState({ items: withState("WAITING") });
    throw thrownValue;
  }

  const resultsByRef = new Map(
    results.map((result) => [result.clientRef, result]),
  );
  const accepted: Pass[] = [];
  const rejected: OfflinePassQueueItem[] = [];
  const remainingItems: OfflinePassQueueItem[] = [];
  for (const item of useOfflinePassStore.getState().items) {
    const result = resultsByRef.get(item.clientRef);
    if (!uploadingRefs.has(item.clientRef) || result === undefined) {
      // Not part of this upload, or the answer skipped it: it waits.
      remainingItems.push(
        item.state === "UPLOADING" ? { ...item, state: "WAITING" } : item,
      );
    } else if (result.result === "ACCEPTED") {
      analytics.track("offline_pass_synced", {
        result: "accepted",
        minutes_waiting: minutesSince(item.createdAt),
      });
      if (result.pass) {
        accepted.push(result.pass);
      }
    } else {
      analytics.track("offline_pass_synced", {
        result: "rejected",
        error_code: result.error?.code,
        minutes_waiting: minutesSince(item.createdAt),
      });
      const rejectedItem: OfflinePassQueueItem = {
        ...item,
        state: "REJECTED",
        rejectionCode: result.error?.code,
        rejectionMessage: result.error?.message,
      };
      rejected.push(rejectedItem);
      remainingItems.push(rejectedItem);
    }
  }
  await setItems(remainingItems);
  // A code the platform has seen is spent, stored or refused: it leaves the
  // phone's pool at once, before the next read of the form data tops it up.
  await forgetGateCodes(
    results
      .map((result) =>
        waitingItems.find((item) => item.clientRef === result.clientRef),
      )
      .flatMap((item) => (item === undefined ? [] : [item.gateCode])),
  );

  if (
    rejected.some(
      (item) =>
        item.rejectionCode !== undefined &&
        KEY_TROUBLE_CODES.has(item.rejectionCode),
    )
  ) {
    await ensureDevicePassKey(apiClient, { isForced: true }).catch(
      () => undefined,
    );
  }
  if (rejected.some((item) => item.rejectionCode === "ACCESS_PAUSED")) {
    // The estate paused gate access while the phone was offline.
    await noteGateAccess(tenancyId, true);
  }
  return { accepted, rejected };
}

/**
 * Why the platform refused a pass, as the middle of the red row's
 * sentence: the app's words for the codes of the offline batch, otherwise
 * the first sentence of the platform's message.
 */
function rejectionReason(item: OfflinePassQueueItem): string {
  const reasons: Record<string, string> = copy.passes.offline.rejectionReasons;
  const knownReason =
    item.rejectionCode === undefined ? undefined : reasons[item.rejectionCode];
  if (knownReason !== undefined) {
    return knownReason;
  }
  const firstSentence =
    (item.rejectionMessage ?? "").trim().split(/[.!?]\s/)[0] ?? "";
  return firstSentence.replace(/[.!]+$/, "");
}

/** "Pass for Uncle Femi couldn't be saved: {reason}. This code won't work." */
export function rejectedPassSentence(item: OfflinePassQueueItem): string {
  const name =
    item.guestName ??
    item.company ??
    (item.type === "DELIVERY"
      ? copy.passes.unnamedDelivery
      : copy.passes.unnamedGuest);
  return copy.passes.offline.rejected(name, rejectionReason(item));
}

/**
 * A queued pass in the shape the pass screens draw: the code and the token
 * of the QR are real; it has no public page until the platform stores it.
 */
export function offlinePassAsPass(item: OfflinePassQueueItem, now: Date): Pass {
  const hasStarted = Date.parse(item.validFrom) <= now.getTime();
  return {
    id: item.clientRef,
    type: item.type,
    status: hasStarted ? "ACTIVE" : "SCHEDULED",
    displayStatus: hasStarted ? "EXPECTED" : "SCHEDULED",
    suspended: false,
    guestName: item.guestName,
    company: item.company,
    partySize: item.partySize,
    entryRule: "SINGLE",
    validFrom: item.validFrom,
    validUntil: item.validUntil,
    noteForGate: item.noteForGate,
    gateId: null,
    gateName: null,
    hostName: item.hostName,
    estateName: item.estateName,
    gateCode: item.gateCode,
    publicCode: "",
    publicUrl: "",
    token: item.signedToken,
    tokenVersion: 1,
    origin: "DEVICE_OFFLINE",
    entriesUsed: 0,
    visited: false,
    lastSharedAt: null,
    revokedAt: null,
    createdAt: item.createdAt,
    version: 0,
  };
}
