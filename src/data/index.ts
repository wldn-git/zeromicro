import { useSyncStore } from '../stores/useSyncStore';
import { createMockDataRepos } from './mock';
import type { DataRepos } from './repo';
import {
  createSheetsClient,
  createSheetsDataRepos,
  createSheetsFlushHandlers,
  requestPersistentStorage,
  SyncQueue,
  type SheetsClient,
} from './sheets';

export type DataSourceMode = 'mock' | 'sheets';

let cachedRepos: DataRepos | null = null;
let cachedSyncQueue: SyncQueue | null = null;
let cachedClient: SheetsClient | null = null;

export function getDataSource(): DataSourceMode {
  const raw = (import.meta.env.VITE_DATA_SOURCE ?? 'mock')
    .toString()
    .toLowerCase();
  return raw === 'sheets' ? 'sheets' : 'mock';
}

function getSheetsClientInstance(): SheetsClient {
  if (!cachedClient) {
    cachedClient = createSheetsClient({
      apiUrl: import.meta.env.VITE_API_URL ?? '',
      getToken: () =>
        typeof localStorage !== 'undefined'
          ? localStorage.getItem('zeromikro_token') ?? ''
          : '',
    });
  }
  return cachedClient;
}

export function getSheetsSyncQueue(): SyncQueue {
  if (!cachedSyncQueue) {
    cachedSyncQueue = new SyncQueue({
      onCountsChange: (counts) => {
        const store = useSyncStore.getState();
        store.setCounts(counts.pending + counts.sending, counts.failed);
        store.setSyncing(counts.sending > 0);
        if (counts.synced > 0 && counts.pending === 0 && counts.failed === 0) {
          store.markSyncedNow();
        }
      },
    });
  }
  return cachedSyncQueue;
}

/**
 * Menginisialisasi penyimpanan persisten dan pemicu flush otomatis
 * (online, visibilitychange, interval 30 detik).
 */
export function initOfflineSync(): () => void {
  void requestPersistentStorage();

  const queue = getSheetsSyncQueue();
  const handlers = createSheetsFlushHandlers(getSheetsClientInstance());
  if (getDataSource() === 'sheets' && import.meta.env.VITE_API_URL) {
    return queue.startAutoFlush(handlers, 30_000);
  }
  return () => {};
}

export async function retrySyncQueueNow(): Promise<void> {
  const queue = getSheetsSyncQueue();
  const store = useSyncStore.getState();
  store.setSyncing(true);
  try {
    await queue.retryFailed();
    if (getDataSource() === 'sheets' && import.meta.env.VITE_API_URL) {
      const handlers = createSheetsFlushHandlers(getSheetsClientInstance());
      const res = await queue.flush(handlers);
      if (res.synced > 0) {
        store.markSyncedNow();
      }
    }
  } finally {
    store.setSyncing(false);
  }
}

export function getDataRepos(): DataRepos {
  if (cachedRepos) return cachedRepos;

  const source = getDataSource();
  if (source === 'sheets') {
    cachedRepos = createSheetsDataRepos({
      client: getSheetsClientInstance(),
      syncQueue: getSheetsSyncQueue(),
    });
  } else {
    cachedRepos = createMockDataRepos({ delayMs: 150 });
  }

  return cachedRepos;
}

export * from './types';
export * from './repo';
export { createMockDataRepos } from './mock';
export {
  createSheetsClient,
  createSheetsDataRepos,
  createSheetsFlushHandlers,
  SheetsClient,
  SheetsHttpError,
  SheetsOfflineDB,
  SyncQueue,
  MAX_BACKOFF_MS,
  classifySyncError,
  computeExponentialBackoffMs,
  requestPersistentStorage,
} from './sheets';
