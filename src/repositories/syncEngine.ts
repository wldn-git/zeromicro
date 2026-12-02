import type { SyncEntityType, SyncQueueItem } from '../domain/types';
import type { ZeroMikroDexieDB } from './db';

export function computeBackoffMs(retryCount: number): number {
  const safeRetry = Math.max(0, retryCount);
  return Math.min(60_000, 1000 * 2 ** safeRetry);
}

export interface EnqueueInput {
  entityType: SyncEntityType;
  recordId: string;
  localPhotoId?: string;
  payload: unknown;
}

export type PhotoUploader = (localPhotoId: string) => Promise<string>;
export type RecordPusher = (
  item: SyncQueueItem,
  uploadedPhotoUrl?: string
) => Promise<void>;

export class SyncEngine {
  private readonly db: ZeroMikroDexieDB;
  private readonly uploadPhoto: PhotoUploader;
  private readonly pushRecord: RecordPusher;
  private readonly onCountsChange?: (pending: number, failed: number) => void;
  private flushing = false;

  constructor(
    db: ZeroMikroDexieDB,
    uploadPhoto: PhotoUploader,
    pushRecord: RecordPusher,
    onCountsChange?: (pending: number, failed: number) => void
  ) {
    this.db = db;
    this.uploadPhoto = uploadPhoto;
    this.pushRecord = pushRecord;
    this.onCountsChange = onCountsChange;
  }

  /**
   * Menambahkan item ke antrean sinkronisasi secara idempoten berdasarkan recordId.
   */
  async enqueue(input: EnqueueInput): Promise<SyncQueueItem> {
    const existing = await this.db.sync_queue
      .where('recordId')
      .equals(input.recordId)
      .first();

    if (existing) {
      return existing;
    }

    const now = new Date().toISOString();
    const item: SyncQueueItem = {
      id: crypto.randomUUID(),
      entityType: input.entityType,
      recordId: input.recordId,
      localPhotoId: input.localPhotoId,
      payloadJson: JSON.stringify(input.payload),
      status: 'pending',
      retryCount: 0,
      nextRetryAt: 0,
      createdAt: now,
      updatedAt: now,
    };

    await this.db.sync_queue.put(item);
    await this.notifyCounts();
    return item;
  }

  async getCounts(): Promise<{ pending: number; failed: number }> {
    const all = await this.db.sync_queue.toArray();
    let pending = 0;
    let failed = 0;
    for (const item of all) {
      if (item.status === 'pending') pending += 1;
      else if (item.status === 'failed') failed += 1;
    }
    return { pending, failed };
  }

  async getPendingRecordIds(): Promise<Set<string>> {
    const rows = await this.db.sync_queue
      .filter((item) => item.status === 'pending' || item.status === 'failed')
      .toArray();
    return new Set(rows.map((r) => r.recordId));
  }

  private async notifyCounts(): Promise<void> {
    if (!this.onCountsChange) return;
    const { pending, failed } = await this.getCounts();
    this.onCountsChange(pending, failed);
  }

  /**
   * Memproses antrean pending/failed yang sudah jatuh tempo retry-nya.
   */
  async flush(nowMs: number = Date.now()): Promise<{
    synced: number;
    failed: number;
  }> {
    if (this.flushing) {
      return { synced: 0, failed: 0 };
    }
    this.flushing = true;

    let syncedCount = 0;
    let failedCount = 0;

    try {
      const candidates = await this.db.sync_queue
        .filter(
          (item) =>
            (item.status === 'pending' || item.status === 'failed') &&
            item.nextRetryAt <= nowMs
        )
        .sortBy('createdAt');

      for (const item of candidates) {
        try {
          let uploadedUrl: string | undefined;
          if (item.localPhotoId) {
            uploadedUrl = await this.uploadPhoto(item.localPhotoId);
          }
          await this.pushRecord(item, uploadedUrl);
          await this.db.sync_queue.update(item.id, {
            status: 'synced',
            lastError: undefined,
            updatedAt: new Date(nowMs).toISOString(),
          });
          syncedCount += 1;
        } catch (err) {
          const nextRetryCount = item.retryCount + 1;
          const backoff = computeBackoffMs(item.retryCount);
          const message =
            err instanceof Error ? err.message : 'Gagal sinkronisasi';

          await this.db.sync_queue.update(item.id, {
            status: 'failed',
            retryCount: nextRetryCount,
            nextRetryAt: nowMs + backoff,
            lastError: message,
            updatedAt: new Date(nowMs).toISOString(),
          });
          failedCount += 1;
        }
      }

      await this.notifyCounts();
      return { synced: syncedCount, failed: failedCount };
    } finally {
      this.flushing = false;
    }
  }
}
