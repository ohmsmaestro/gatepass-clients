import { addStorageWipeHandler } from "@gatepass/mobile-shell";
import { Image } from "expo-image";

/**
 * How pictures fetched from the platform are kept (TICKETS LND-244):
 * `expo-image` holds them in memory and on the phone's disk, so a profile
 * photo or an evidence thumbnail seen once is not downloaded again.
 */
export const THUMBNAIL_CACHE_POLICY = "memory-disk" as const;

/**
 * Empties the picture cache. Called on sign-out, so the next person on
 * this phone finds no picture of the last one. A failure is ignored: the
 * system clears the cache folder on its own when space runs low.
 */
export async function clearThumbnailCache(): Promise<void> {
  await Promise.all([
    Image.clearMemoryCache().catch(() => false),
    Image.clearDiskCache().catch(() => false),
  ]);
}

/**
 * Every wipe of the account's data on this phone empties the picture
 * cache too: a sign-out, and also a session the platform ended (remote
 * sign-out, a refused refresh), which does not pass through `useSignOut`.
 * Call once at app start.
 */
export function clearThumbnailCacheOnWipe(): void {
  addStorageWipeHandler(clearThumbnailCache);
}
