import { dehydrate, type QueryClient } from "@tanstack/react-query";

const DATABASE_NAME = "vmsfront-offline-cache";
const DATABASE_VERSION = 1;
const STORE_NAME = "query-snapshots";
const SNAPSHOT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;
const SNAPSHOT_MAX_BYTES = 4 * 1024 * 1024;
const QUERY_MAX_BYTES = 512 * 1024;
const MAX_CACHED_QUERIES = 120;

type StoredSnapshot = {
  key: string;
  savedAt: number;
  state: ReturnType<typeof dehydrate>;
};

let databasePromise: Promise<IDBDatabase> | null = null;
let writeQueue = Promise.resolve();

function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is unavailable"));
  }

  const pending = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Offline cache upgrade is blocked"));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });
  databasePromise = pending;
  return pending;
}

function snapshotKey(userId: string) {
  return `user:${userId}`;
}

export async function restoreOfflineQueryCache(
  userId: string,
): Promise<StoredSnapshot | null> {
  const database = await openDatabase();
  const snapshot = await new Promise<StoredSnapshot | undefined>((resolve, reject) => {
    const request = database
      .transaction(STORE_NAME, "readonly")
      .objectStore(STORE_NAME)
      .get(snapshotKey(userId));
    request.onsuccess = () => resolve(request.result as StoredSnapshot | undefined);
    request.onerror = () => reject(request.error);
  });

  if (!snapshot) return null;
  if (Date.now() - snapshot.savedAt > SNAPSHOT_MAX_AGE_MS) {
    await clearOfflineQueryCache(userId);
    return null;
  }
  return snapshot;
}

export function persistOfflineQueryCache(userId: string, client: QueryClient) {
  const candidates = client
    .getQueryCache()
    .getAll()
    .filter((query) => query.state.data !== undefined)
    .sort((left, right) => right.state.dataUpdatedAt - left.state.dataUpdatedAt);
  const selectedHashes = new Set<string>();
  let estimatedBytes = 0;

  for (const query of candidates) {
    if (selectedHashes.size >= MAX_CACHED_QUERIES) break;
    try {
      const size = JSON.stringify(query.state.data)?.length ?? 0;
      if (size === 0 || size > QUERY_MAX_BYTES) continue;
      if (estimatedBytes + size > SNAPSHOT_MAX_BYTES) continue;
      selectedHashes.add(query.queryHash);
      estimatedBytes += size;
    } catch {
      // Query data that cannot be serialized is not suitable for offline restore.
    }
  }

  const state = dehydrate(client, {
    shouldDehydrateQuery: (query) => selectedHashes.has(query.queryHash),
    shouldDehydrateMutation: () => false,
  });

  writeQueue = writeQueue.then(async () => {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({
        key: snapshotKey(userId),
        savedAt: Date.now(),
        state,
      } satisfies StoredSnapshot);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }).catch(() => undefined);

  return writeQueue;
}

export function clearOfflineQueryCache(userId: string) {
  writeQueue = writeQueue.then(async () => {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(snapshotKey(userId));
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  }).catch(() => undefined);

  return writeQueue;
}
