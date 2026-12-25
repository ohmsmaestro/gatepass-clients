import {
  encryptedStore,
  readMovingFromSecureStorage,
} from "@gatepass/mobile-shell/native";

/**
 * The difference between the platform's clock and the phone's (SYSTEM_DESIGN
 * sections 4.4 and 13). It is refreshed from the `Date` header of every
 * API answer and kept on the phone (encrypted MMKV `offline` store, with
 * the pass queue it serves), so a pass signed without internet carries
 * the platform's time even when the phone's clock is wrong.
 */
const offlineStore = encryptedStore("offline");
const OFFSET_KEY = "serverClockOffset";
let offsetMilliseconds: number | null = null;
let storedOffsetMilliseconds: number | null = null;

/** The `Date` header has whole seconds; a smaller change is not written again. */
const WRITE_THRESHOLD_MILLISECONDS = 2_000;

/** Reads the stored offset once at app start (before any answer arrives). */
export async function restoreServerClockOffset(): Promise<void> {
  if (offsetMilliseconds !== null) {
    return;
  }
  const storedText = await readMovingFromSecureStorage(
    offlineStore,
    OFFSET_KEY,
    OFFSET_KEY,
  );
  const storedOffset = storedText === null ? Number.NaN : Number(storedText);
  if (Number.isFinite(storedOffset) && offsetMilliseconds === null) {
    offsetMilliseconds = storedOffset;
    storedOffsetMilliseconds = storedOffset;
  }
}

/** Called with the `Date` header of every API answer. */
export function noteServerDate(serverDate: Date): void {
  const newOffset = serverDate.getTime() - Date.now();
  offsetMilliseconds = newOffset;
  if (
    storedOffsetMilliseconds === null ||
    Math.abs(storedOffsetMilliseconds - newOffset) > WRITE_THRESHOLD_MILLISECONDS
  ) {
    storedOffsetMilliseconds = newOffset;
    void offlineStore
      .write(OFFSET_KEY, String(newOffset))
      .catch(() => undefined);
  }
}

/** False until one API answer was seen on this phone for this account. */
export function hasServerClockOffset(): boolean {
  return offsetMilliseconds !== null;
}

/** The platform's time now, as well as the phone knows it. */
export function serverNow(): Date {
  return new Date(Date.now() + (offsetMilliseconds ?? 0));
}

/** Forgets the offset: sign-out deletes the stored value with the rest of the store. */
export function forgetServerClockOffset(): void {
  offsetMilliseconds = null;
  storedOffsetMilliseconds = null;
}
