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
 * Menginisialisasi penyimpanan persisten dan pemicu flush otomatis.
 * Hanya membuka SheetsOfflineDB ketika VITE_DATA_SOURCE=sheets.
 */
export function initOfflineSync(): () => void {
  void requestPersistentStorage();

  if (typeof window !== 'undefined') {
    const onOnline = () => useSyncStore.getState().setOnline(true);
    const onOffline = () => useSyncStore.getState().setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (getDataSource() === 'sheets' && import.meta.env.VITE_API_URL) {
      const queue = getSheetsSyncQueue();
      const handlers = createSheetsFlushHandlers(getSheetsClientInstance());
      const stopAutoFlush = queue.startAutoFlush(handlers, 30_000);
      return () => {
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
        stopAutoFlush();
      };
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }

  return () => {};
}

export async function retrySyncQueueNow(): Promise<void> {
  const store = useSyncStore.getState();
  store.setSyncing(true);
  try {
    if (getDataSource() === 'sheets' && import.meta.env.VITE_API_URL) {
      const queue = getSheetsSyncQueue();
      await queue.retryFailed();
      const handlers = createSheetsFlushHandlers(getSheetsClientInstance());
      const res = await queue.flush(handlers);
      if (res.synced > 0) {
        store.markSyncedNow();
      }
    } else {
      store.setCounts(0, 0);
      store.markSyncedNow();
    }
  } finally {
    store.setSyncing(false);
  }
}

export async function resetDemoData(): Promise<void> {
  const repos = getDataRepos();
  if (repos.resetDemoData) {
    await repos.resetDemoData();
  }
}

export function getDataRepos(): DataRepos {
  if (cachedRepos) return cachedRepos;

  const source = getDataSource();
  if (source === 'sheets') {
    cachedRepos = createSheetsDataRepos({
      client: getSheetsClientInstance(),
      apiUrl: import.meta.env.VITE_API_URL ?? '',
      syncQueue: getSheetsSyncQueue(),
    });
  } else {
    cachedRepos = createMockDataRepos({
      delayMs: 150,
      onPendingChange: (pendingCount) => {
        const store = useSyncStore.getState();
        store.setCounts(pendingCount, 0);
        if (pendingCount === 0) {
          store.markSyncedNow();
        }
      },
    });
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
  STUCK_SENDING_MS,
  SYNCED_RETENTION_MS,
  classifySyncError,
  computeExponentialBackoffMs,
  requestPersistentStorage,
} from './sheets';
