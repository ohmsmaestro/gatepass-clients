import {
  type Query,
  type QueryKey,
  useQueryClient,
} from "@tanstack/react-query";
import {
  type PersistedClient,
  type Persister,
  persistQueryClient,
} from "@tanstack/react-query-persist-client";
import { useEffect } from "react";
import { useSessionStore } from "../session/session-store";
import { encryptedStore } from "./encrypted-storage";

const PERSISTED_CLIENT_KEY = "client";
const WRITE_DELAY_MILLISECONDS = 1_000;
/** Hard cap of the persisted cache (tenant SYSTEM_DESIGN section 14). */
const DEFAULT_MAXIMUM_BYTES = 10 * 1024 * 1024;
/** `setTimeout` cannot wait longer than this; a longer `gcTime` would fire at once. */
const LONGEST_TIMER_MILLISECONDS = 2_147_483_647;

/**
 * Drops the queries that were updated longest ago until the text fits.
 * Returns `null` when even an empty cache would not fit.
 */
function serializeWithinLimit(
  persistedClient: PersistedClient,
  maximumBytes: number,
): string | null {
  let serialized = JSON.stringify(persistedClient);
  if (serialized.length <= maximumBytes) {
    return serialized;
  }
  const queriesOldestFirst = [...persistedClient.clientState.queries].sort(
    (firstQuery, secondQuery) =>
      firstQuery.state.dataUpdatedAt - secondQuery.state.dataUpdatedAt,
  );
  while (queriesOldestFirst.length > 0 && serialized.length > maximumBytes) {
    // A quarter at a time keeps this to a handful of passes.
    queriesOldestFirst.splice(
      0,
      Math.max(1, Math.floor(queriesOldestFirst.length / 4)),
    );
    serialized = JSON.stringify({
      ...persistedClient,
      clientState: {
        ...persistedClient.clientState,
        queries: queriesOldestFirst,
      },
    });
  }
  return serialized.length <= maximumBytes ? serialized : null;
}

/**
 * The persister of the TanStack Query cache on the encrypted MMKV
 * `query-cache` store. Writes are delayed by a second so a burst of
 * updates is one write.
 */
export function createEncryptedQueryPersister(
  maximumBytes: number = DEFAULT_MAXIMUM_BYTES,
): Persister {
  const store = encryptedStore("query-cache");
  let writeTimer: ReturnType<typeof setTimeout> | null = null;
  let latestClient: PersistedClient | null = null;

  async function writeLatest(): Promise<void> {
    writeTimer = null;
    if (latestClient === null) {
      return;
    }
    const serialized = serializeWithinLimit(latestClient, maximumBytes);
    latestClient = null;
    try {
      if (serialized === null) {
        await store.remove(PERSISTED_CLIENT_KEY);
      } else {
        await store.write(PERSISTED_CLIENT_KEY, serialized);
      }
    } catch {
      // Storage full or unreadable: the app runs on the memory cache.
    }
  }

  return {
    persistClient(persistedClient) {
      latestClient = persistedClient;
      writeTimer ??= setTimeout(
        () => void writeLatest(),
        WRITE_DELAY_MILLISECONDS,
      );
    },
    async restoreClient() {
      try {
        const serialized = await store.read(PERSISTED_CLIENT_KEY);
        return serialized === null
          ? undefined
          : (JSON.parse(serialized) as PersistedClient);
      } catch {
        return undefined;
      }
    },
    async removeClient() {
      latestClient = null;
      if (writeTimer !== null) {
        clearTimeout(writeTimer);
        writeTimer = null;
      }
      try {
        await store.remove(PERSISTED_CLIENT_KEY);
      } catch {
        // Nothing was stored.
      }
    },
  };
}

interface QueryCachePersistenceOptions {
  /** Part of the cache buster: a new build never reads an old build's cache. */
  appVersion: string;
  /** How long a persisted answer may be shown: 30 days (tenant), 24 hours (landlord). */
  maximumAgeMilliseconds: number;
  /**
   * The allow-list: only queries this accepts are written. Keep anything
   * with an identity number, a full account number, a step-up token or a
   * short-lived file URL out.
   */
  shouldPersistQueryKey: (queryKey: QueryKey) => boolean;
  /**
   * More of the buster, when the cache belongs to something narrower than
   * the user: the landlord app passes the active profile id.
   */
  scope?: string | null;
  /**
   * Changes what is written for one query, e.g. takes short-lived photo
   * links out (TEN-217). It is given the answer held in memory and must
   * return a copy: the cache in memory is never changed. Left out, the
   * answer is written as it is.
   */
  redactPersistedData?: (queryKey: QueryKey, data: unknown) => unknown;
}

/** A persister that writes each query's answer through `redactPersistedData`. */
function withRedaction(
  persister: Persister,
  redactPersistedData: (queryKey: QueryKey, data: unknown) => unknown,
): Persister {
  return {
    ...persister,
    persistClient(persistedClient) {
      return persister.persistClient({
        ...persistedClient,
        clientState: {
          ...persistedClient.clientState,
          queries: persistedClient.clientState.queries.map(
            (dehydratedQuery) => ({
              ...dehydratedQuery,
              state: {
                ...dehydratedQuery.state,
                data: redactPersistedData(
                  dehydratedQuery.queryKey,
                  dehydratedQuery.state.data,
                ),
              },
            }),
          ),
        },
      });
    },
  };
}

/**
 * Persists the allow-listed part of the query cache to the encrypted
 * `query-cache` store while a user is signed in, and restores it on the
 * next start (cache-first screens, offline reads). The buster is the app
 * version plus the user id (plus `scope`), so one account never reads
 * another's cache. Sign-out deletes the store with the rest of the wipe.
 *
 * Mount once, inside `ApiProvider`.
 */
export function useQueryCachePersistence({
  appVersion,
  maximumAgeMilliseconds,
  shouldPersistQueryKey,
  scope = null,
  redactPersistedData,
}: QueryCachePersistenceOptions): void {
  const queryClient = useQueryClient();
  const userId = useSessionStore((session) => session.user?.id ?? null);

  useEffect(() => {
    if (userId === null) {
      return undefined;
    }
    // A persisted query must stay in memory at least as long as it may be
    // restored, or the next write would drop it.
    const currentDefaults = queryClient.getDefaultOptions();
    queryClient.setDefaultOptions({
      ...currentDefaults,
      queries: {
        ...currentDefaults.queries,
        gcTime: Math.min(maximumAgeMilliseconds, LONGEST_TIMER_MILLISECONDS),
      },
    });
    const [stopPersisting] = persistQueryClient({
      queryClient,
      persister:
        redactPersistedData === undefined
          ? createEncryptedQueryPersister()
          : withRedaction(createEncryptedQueryPersister(), redactPersistedData),
      maxAge: maximumAgeMilliseconds,
      buster: [appVersion, userId, scope ?? ""].join(":"),
      dehydrateOptions: {
        shouldDehydrateQuery: (query: Query) =>
          query.state.status === "success" &&
          shouldPersistQueryKey(query.queryKey),
      },
    });
    return stopPersisting;
  }, [
    queryClient,
    userId,
    scope,
    appVersion,
    maximumAgeMilliseconds,
    shouldPersistQueryKey,
    redactPersistedData,
  ]);
}
