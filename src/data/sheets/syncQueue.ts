import { SheetsHttpError } from './client';
import {
  SheetsOfflineDB,
  type Job,
  type JobType,
  type StoredPhoto,
} from './db';

export const MAX_BACKOFF_MS = 5 * 60 * 1000; // 5 menit
export const STUCK_SENDING_MS = 2 * 60 * 1000; // 2 menit
export const SYNCED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

/**
 * Menghitung jeda retry exponential backoff + jitter (maks 5 menit).
 * attempts >= 1: 1s, 2s, 4s, 8s ... capped at 300_000ms + jitter hingga 20%.
 */
export function computeExponentialBackoffMs(
  attempts: number,
  randomFn: () => number = Math.random,
  baseMs = 1000,
  maxMs = MAX_BACKOFF_MS
): number {
  const exp = Math.max(0, attempts - 1);
  const raw = Math.min(maxMs, baseMs * 2 ** exp);
  const jitter = Math.round(raw * 0.2 * Math.max(0, Math.min(1, randomFn())));
  return Math.min(maxMs, raw + jitter);
}

export type ErrorClassification = 'duplicate' | 'permanent' | 'transient';

/**
 * Membedakan duplicate (dianggap sukses), error permanen (4xx -> failed),
 * dan error sementara (jaringan, 5xx, 408, 429, kuota -> retry).
 */
export function classifySyncError(err: unknown): ErrorClassification {
  const message =
    err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();

  const status =
    err instanceof SheetsHttpError
      ? err.status
      : typeof (err as { status?: unknown })?.status === 'number'
        ? ((err as { status: number }).status)
        : undefined;

  if (
    status === 409 ||
    message.includes('duplicate') ||
    message.includes('duplikat') ||
    message.includes('already exists') ||
    message.includes('sudah ada')
  ) {
    return 'duplicate';
  }

  if (
    status === 408 ||
    status === 429 ||
    (typeof status === 'number' && status >= 500) ||
    message.includes('quota') ||
    message.includes('kuota') ||
    message.includes('rate limit') ||
    message.includes('too many times') ||
    message.includes('exceeded') ||
    message.includes('lock') ||
    message.includes('busy') ||
    message.includes('network') ||
    message.includes('offline') ||
    message.includes('failed to fetch') ||
    message.includes('timeout')
  ) {
    return 'transient';
  }

  if (typeof status === 'number' && status >= 400 && status < 500) {
    return 'permanent';
  }

  // Error jaringan umum (mis. TypeError dari fetch) dianggap sementara
  return 'transient';
}

export interface EnqueueJobInput {
  id?: string;
  type: JobType;
  payload: Record<string, unknown>;
  photo?: Omit<StoredPhoto, 'id' | 'createdAt'> & { id?: string };
  createdAt?: number;
}

export interface SyncCounts {
  pending: number;
  sending: number;
  synced: number;
  failed: number;
}

export interface FlushHandlers {
  uploadPhoto: (photo: StoredPhoto) => Promise<string>;
  submitJob: (job: Job) => Promise<void>;
}

interface WebLockManagerLike {
  request: <T>(
    name: string,
    options: { ifAvailable?: boolean },
    callback: (lock: unknown | null) => Promise<T>
  ) => Promise<T>;
}

export interface SyncQueueOptions {
  db?: SheetsOfflineDB;
  lockName?: string;
  locks?: WebLockManagerLike;
  randomFn?: () => number;
  onCountsChange?: (counts: SyncCounts) => void;
}

export class SyncQueue {
  private readonly db: SheetsOfflineDB;
  private readonly lockName: string;
  private readonly locks?: WebLockManagerLike;
  private readonly randomFn: () => number;
  private readonly onCountsChange?: (counts: SyncCounts) => void;
  private inMemoryLocked = false;
  private stopLifecycleFn: (() => void) | null = null;

  constructor(options: SyncQueueOptions = {}) {
    this.db = options.db ?? new SheetsOfflineDB();
    this.lockName = options.lockName ?? 'zeromikro-sync-flush';
    this.locks =
      options.locks ??
      (typeof navigator !== 'undefined' && 'locks' in navigator
        ? (navigator.locks as unknown as WebLockManagerLike)
        : undefined);
    this.randomFn = options.randomFn ?? Math.random;
    this.onCountsChange = options.onCountsChange;
  }

  /**
   * Membuat UUID sekali dan menulis job + foto dalam satu transaksi atomik Dexie.
   * Idempoten: jika job dengan id sama sudah ada, kembalikan tanpa menggandakan.
   */
  async enqueue(input: EnqueueJobInput): Promise<Job> {
    const jobId = input.id ?? crypto.randomUUID();
    const now = input.createdAt ?? Date.now();

    const saved = await this.db.transaction(
      'rw',
      [this.db.queue, this.db.photos],
      async () => {
        const existing = await this.db.queue.get(jobId);
        if (existing) {
          return existing;
        }

        let photoId: string | undefined;
        if (input.photo) {
          photoId = input.photo.id ?? crypto.randomUUID();
          await this.db.photos.put({
            id: photoId,
            dataUrl: input.photo.dataUrl,
            mimeType: input.photo.mimeType,
            sizeBytes: input.photo.sizeBytes,
            createdAt: now,
          });
        }

        const job: Job = {
          id: jobId,
          type: input.type,
          payload: { ...input.payload, id: jobId },
          photoId,
          status: 'pending',
          attempts: 0,
          nextTryAt: 0,
          createdAt: now,
        };

        await this.db.queue.put(job);
        return job;
      }
    );

    await this.notifyCounts();
    return saved;
  }

  async getJob(id: string): Promise<Job | undefined> {
    return this.db.queue.get(id);
  }

  async getPhoto(id: string): Promise<StoredPhoto | undefined> {
    return this.db.photos.get(id);
  }

  async savePhoto(photo: StoredPhoto): Promise<StoredPhoto> {
    await this.db.photos.put(photo);
    return photo;
  }

  async getPendingRecordIds(): Promise<Set<string>> {
    const rows = await this.db.queue
      .filter((j) => j.status === 'pending' || j.status === 'sending' || j.status === 'failed')
      .toArray();
    return new Set(rows.map((r) => r.id));
  }

  /**
   * Mengembalikan job yang tersangkut di status 'sending' > timeoutMs kembali ke 'pending'.
   */
  async recoverStuckSending(
    nowMs: number = Date.now(),
    timeoutMs: number = STUCK_SENDING_MS
  ): Promise<number> {
    const stuck = await this.db.queue
      .where('status')
      .equals('sending')
      .and((job) => nowMs - (job.sendingStartedAt ?? job.createdAt) >= timeoutMs)
      .toArray();

    for (const job of stuck) {
      await this.db.queue.update(job.id, {
        status: 'pending',
        sendingStartedAt: undefined,
      });
    }
    if (stuck.length > 0) {
      await this.notifyCounts();
    }
    return stuck.length;
  }

  /**
   * Menghapus job berstatus 'synced' yang lebih lama dari retentionMs (default 7 hari).
   */
  async pruneOldSyncedJobs(
    nowMs: number = Date.now(),
    retentionMs: number = SYNCED_RETENTION_MS
  ): Promise<number> {
    const oldJobs = await this.db.queue
      .where('status')
      .equals('synced')
      .and((job) => nowMs - (job.syncedAt ?? job.createdAt) >= retentionMs)
      .toArray();

    if (oldJobs.length > 0) {
      await this.db.queue.bulkDelete(oldJobs.map((j) => j.id));
    }
    return oldJobs.length;
  }

  async listJobs(): Promise<Job[]> {
    return this.db.queue.orderBy('createdAt').toArray();
  }

  async getCounts(): Promise<SyncCounts> {
    const all = await this.db.queue.toArray();
    const counts: SyncCounts = { pending: 0, sending: 0, synced: 0, failed: 0 };
    for (const job of all) {
      counts[job.status] += 1;
    }
    return counts;
  }

  private async notifyCounts(): Promise<void> {
    if (!this.onCountsChange) return;
    this.onCountsChange(await this.getCounts());
  }

  /**
   * Mereset job gagal (atau semua job failed) menjadi pending agar bisa dicoba ulang.
   */
  async retryFailed(jobId?: string): Promise<number> {
    let updated = 0;
    if (jobId) {
      const job = await this.db.queue.get(jobId);
      if (job && job.status === 'failed') {
        await this.db.queue.update(jobId, {
          status: 'pending',
          nextTryAt: 0,
          lastError: undefined,
        });
        updated = 1;
      }
    } else {
      const failedJobs = await this.db.queue
        .where('status')
        .equals('failed')
        .toArray();
      for (const job of failedJobs) {
        await this.db.queue.update(job.id, {
          status: 'pending',
          nextTryAt: 0,
          lastError: undefined,
        });
        updated += 1;
      }
    }
    await this.notifyCounts();
    return updated;
  }

  private async runWithLock<T>(
    fn: () => Promise<T>,
    fallbackWhenLocked: T
  ): Promise<T> {
    if (this.locks) {
      return this.locks.request(
        this.lockName,
        { ifAvailable: true },
        async (lock) => {
          if (!lock) return fallbackWhenLocked;
          return fn();
        }
      );
    }

    if (this.inMemoryLocked) {
      return fallbackWhenLocked;
    }
    this.inMemoryLocked = true;
    try {
      return await fn();
    } finally {
      this.inMemoryLocked = false;
    }
  }

  /**
   * Mengirim job berurutan berdasarkan createdAt dengan lock konkurensi,
   * upload foto resumable, klasifikasi error 4xx vs sementara, dan backoff+jitter.
   */
  async flush(
    handlers: FlushHandlers,
    nowMs: number = Date.now()
  ): Promise<{ synced: number; deferred: number; failed: number; skippedLock: boolean }> {
    return this.runWithLock<{
      synced: number;
      deferred: number;
      failed: number;
      skippedLock: boolean;
    }>(
      async () => {
        let synced = 0;
        let deferred = 0;
        let failed = 0;

        await this.recoverStuckSending(nowMs);

        const dueJobs = await this.db.queue
          .where('status')
          .equals('pending')
          .and((job) => job.nextTryAt <= nowMs)
          .sortBy('createdAt');

        for (const job of dueJobs) {
          await this.db.queue.update(job.id, {
            status: 'sending',
            sendingStartedAt: nowMs,
          });
          await this.notifyCounts();

          try {
            let uploadedUrl = job.uploadedUrl;

            // Upload foto resumable: lewati jika uploadedUrl sudah tersimpan
            if (job.photoId && !uploadedUrl) {
              const photo = await this.db.photos.get(job.photoId);
              if (photo) {
                uploadedUrl = await handlers.uploadPhoto(photo);
                await this.db.queue.update(job.id, { uploadedUrl });
              }
            }

            const payloadWithUrl = uploadedUrl
              ? { ...job.payload, foto_url: uploadedUrl }
              : job.payload;

            const jobToSend: Job = {
              ...job,
              uploadedUrl,
              payload: payloadWithUrl,
              status: 'sending',
            };

            await handlers.submitJob(jobToSend);

            await this.db.transaction(
              'rw',
              [this.db.queue, this.db.photos],
              async () => {
                await this.db.queue.update(job.id, {
                  status: 'synced',
                  uploadedUrl,
                  payload: payloadWithUrl,
                  sendingStartedAt: undefined,
                  syncedAt: nowMs,
                  lastError: undefined,
                });
                // Bersihkan foto lokal setelah berhasil tersinkron agar IndexedDB tidak penuh
                if (job.photoId) {
                  await this.db.photos.delete(job.photoId);
                }
              }
            );
            synced += 1;
          } catch (err) {
            const classification = classifySyncError(err);
            const message =
              err instanceof Error ? err.message : 'Gagal sinkronisasi';

            if (classification === 'duplicate') {
              await this.db.transaction(
                'rw',
                [this.db.queue, this.db.photos],
                async () => {
                  await this.db.queue.update(job.id, {
                    status: 'synced',
                    sendingStartedAt: undefined,
                    syncedAt: nowMs,
                    lastError: undefined,
                  });
                  if (job.photoId) {
                    await this.db.photos.delete(job.photoId);
                  }
                }
              );
              synced += 1;
            } else if (classification === 'permanent') {
              await this.db.queue.update(job.id, {
                status: 'failed',
                attempts: job.attempts + 1,
                sendingStartedAt: undefined,
                lastError: message,
              });
              failed += 1;
            } else {
              const nextAttempts = job.attempts + 1;
              const backoff = computeExponentialBackoffMs(
                nextAttempts,
                this.randomFn
              );
              await this.db.queue.update(job.id, {
                status: 'pending',
                attempts: nextAttempts,
                nextTryAt: nowMs + backoff,
                sendingStartedAt: undefined,
                lastError: message,
              });
              deferred += 1;
            }
          }

          await this.notifyCounts();
        }

        await this.pruneOldSyncedJobs(nowMs);
        return { synced, deferred, failed, skippedLock: false };
      },
      { synced: 0, deferred: 0, failed: 0, skippedLock: true }
    );
  }

  /**
   * Mendaftarkan pemicu flush otomatis: online, visibilitychange, dan interval 30 detik.
   */
  startAutoFlush(handlers: FlushHandlers, intervalMs = 30_000): () => void {
    if (this.stopLifecycleFn) {
      return this.stopLifecycleFn;
    }

    const trigger = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      void this.flush(handlers);
    };

    const onOnline = () => trigger();
    const onVisibility = () => {
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'visible'
      ) {
        trigger();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    const timer =
      typeof setInterval !== 'undefined'
        ? setInterval(trigger, intervalMs)
        : null;

    this.stopLifecycleFn = () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      if (timer !== null) {
        clearInterval(timer);
      }
      this.stopLifecycleFn = null;
    };

    return this.stopLifecycleFn;
  }
}

/**
 * Meminta penyimpanan persisten ke browser agar IndexedDB tidak mudah terhapus.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
