import { useCallback, useEffect, useMemo, useRef } from "react";
import { createContainer } from "unstated-next";
import AuthContext from "./auth-context";

/**
 * Tags of estate SYSTEM_DESIGN section 11. A tag names what an entry
 * shows (`incidents`, `incident:{id}`, `roster:{week}`); a mutation or a
 * realtime event invalidates by tag. `roster:*` matches every week.
 */
export type CacheTag = string;

interface CacheEntry {
  data: unknown;
  /** When the data was read, as epoch milliseconds. */
  fetchedAt: number;
  tags: readonly CacheTag[];
  /** Set by `invalidate`: the next reader must fetch again. */
  isStale: boolean;
}

interface TagSubscriber {
  tags: readonly CacheTag[];
  /** Read again: a tag was invalidated, or the tab was hidden for long. */
  refetch: () => void;
}

/** A tab hidden for longer than this refetches what it shows on return. */
const HIDDEN_REFETCH_MILLISECONDS = 60_000;
const WILDCARD_SUFFIX = ":*";

function tagMatches(invalidatedTag: CacheTag, entryTag: CacheTag): boolean {
  if (invalidatedTag === entryTag) {
    return true;
  }
  if (invalidatedTag.endsWith(WILDCARD_SUFFIX)) {
    return entryTag.startsWith(invalidatedTag.slice(0, -1));
  }
  return false;
}

function anyTagMatches(
  invalidatedTags: readonly CacheTag[],
  entryTags: readonly CacheTag[],
): boolean {
  return invalidatedTags.some((invalidatedTag) =>
    entryTags.some((entryTag) => tagMatches(invalidatedTag, entryTag)),
  );
}

/**
 * The console's small tagged cache (EST-012, ADR-04): what `useFetcher`
 * read last, kept in memory per estate so a page opened again shows at
 * once and is then read again. There is no server-state library.
 *
 * - An entry is `{data, fetchedAt, tags}` under a key made of the estate,
 *   the fetcher's `cacheKey` and its parameters.
 * - `invalidate(...tags)` marks matching entries stale and re-runs the
 *   mounted fetchers (and other subscribers) that carry one of the tags.
 * - Everything is dropped when the estate changes and on sign-out.
 * - A tab that was hidden for more than 60 s re-runs every mounted
 *   subscriber when it is shown again.
 */
function useCacheState() {
  const { membership } = AuthContext.useContainer();
  const activeEstateId = membership?.estateId;
  const entries = useRef(new Map<string, CacheEntry>());
  const subscribers = useRef(new Set<TagSubscriber>());
  const estateIdReference = useRef(activeEstateId);

  // Dropped while rendering, so no fetcher of the new estate can read an
  // entry of the one before it.
  if (estateIdReference.current !== activeEstateId) {
    estateIdReference.current = activeEstateId;
    entries.current.clear();
  }

  /** The key of a fetcher's entry: estate + `cacheKey` + its parameters. */
  const keyFor = useCallback(
    (cacheKey: string, parameters: object): string =>
      `${estateIdReference.current ?? ""}|${cacheKey}|${JSON.stringify(parameters)}`,
    [],
  );

  const read = useCallback(
    (entryKey: string): CacheEntry | undefined => entries.current.get(entryKey),
    [],
  );

  const write = useCallback(
    (entryKey: string, data: unknown, tags: readonly CacheTag[]) => {
      entries.current.set(entryKey, {
        data,
        fetchedAt: Date.now(),
        tags,
        isStale: false,
      });
    },
    [],
  );

  /** Marks entries with any of the tags stale and re-runs their readers. */
  const invalidate = useCallback((...invalidatedTags: CacheTag[]) => {
    for (const cacheEntry of entries.current.values()) {
      if (anyTagMatches(invalidatedTags, cacheEntry.tags)) {
        cacheEntry.isStale = true;
      }
    }
    for (const subscriber of [...subscribers.current]) {
      if (anyTagMatches(invalidatedTags, subscriber.tags)) {
        subscriber.refetch();
      }
    }
  }, []);

  /** Drops every entry (estate switch, sign-out). */
  const clear = useCallback(() => {
    entries.current.clear();
  }, []);

  /** Hears `invalidate` for the tags until the returned function is called. */
  const subscribe = useCallback(
    (tags: readonly CacheTag[], refetch: () => void) => {
      const subscriber: TagSubscriber = { tags, refetch };
      subscribers.current.add(subscriber);
      return () => {
        subscribers.current.delete(subscriber);
      };
    },
    [],
  );

  useEffect(() => {
    let hiddenSince: number | null =
      document.visibilityState === "hidden" ? Date.now() : null;

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        hiddenSince = Date.now();
        return;
      }
      const wasHiddenFor = hiddenSince === null ? 0 : Date.now() - hiddenSince;
      hiddenSince = null;
      if (wasHiddenFor < HIDDEN_REFETCH_MILLISECONDS) {
        return;
      }
      for (const cacheEntry of entries.current.values()) {
        cacheEntry.isStale = true;
      }
      for (const subscriber of [...subscribers.current]) {
        subscriber.refetch();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  return useMemo(
    () => ({ keyFor, read, write, invalidate, clear, subscribe }),
    [keyFor, read, write, invalidate, clear, subscribe],
  );
}

const CacheContext = createContainer(useCacheState);

export default CacheContext;
