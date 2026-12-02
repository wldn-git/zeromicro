import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ZeroMikroDexieDB } from './db';
import { SyncEngine, computeBackoffMs, type RecordPusher } from './syncEngine';

describe('SyncEngine & idempotency', () => {
  let testDb: ZeroMikroDexieDB;

  beforeEach(async () => {
    testDb = new ZeroMikroDexieDB(`TestSyncDB-${crypto.randomUUID()}`);
  });

  it('computeBackoffMs menerapkan exponential backoff dengan batas 60 detik', () => {
    expect(computeBackoffMs(0)).toBe(1000);
    expect(computeBackoffMs(1)).toBe(2000);
    expect(computeBackoffMs(2)).toBe(4000);
    expect(computeBackoffMs(10)).toBe(60_000);
  });

  it('enqueue bersifat idempoten berdasarkan recordId (kirim ulang tidak menggandakan antrean)', async () => {
    const engine = new SyncEngine(
      testDb,
      async () => 'https://drive.test/photo.jpg',
      async () => {}
    );

    const recordId = crypto.randomUUID();
    const first = await engine.enqueue({
      entityType: 'action',
      recordId,
      payload: { id: recordId },
    });
    const second = await engine.enqueue({
      entityType: 'action',
      recordId,
      payload: { id: recordId },
    });

    expect(second.id).toBe(first.id);
    expect(await testDb.sync_queue.count()).toBe(1);
  });

  it('flush mengunggah foto lebih dulu lalu mengirim record dan mengubah status menjadi synced', async () => {
    const uploadPhoto = vi.fn(async () => 'https://drive.test/compressed.webp');
    const pushRecord = vi.fn<RecordPusher>(async () => {});
    const engine = new SyncEngine(testDb, uploadPhoto, pushRecord);

    const recordId = crypto.randomUUID();
    await engine.enqueue({
      entityType: 'action',
      recordId,
      localPhotoId: 'photo-1',
      payload: { id: recordId },
    });

    const result = await engine.flush(10_000);
    expect(result).toEqual({ synced: 1, failed: 0 });
    expect(uploadPhoto).toHaveBeenCalledWith('photo-1');
    expect(pushRecord).toHaveBeenCalledTimes(1);
    expect(pushRecord.mock.calls[0]?.[1]).toBe(
      'https://drive.test/compressed.webp'
    );

    const row = await testDb.sync_queue.where('recordId').equals(recordId).first();
    expect(row?.status).toBe('synced');
  });

  it('flush menandai failed dan menjadwalkan nextRetryAt saat gagal', async () => {
    const engine = new SyncEngine(
      testDb,
      async () => 'https://drive.test/p.jpg',
      async () => {
        throw new Error('Jaringan terputus');
      }
    );

    const recordId = crypto.randomUUID();
    await engine.enqueue({
      entityType: 'observation',
      recordId,
      payload: { id: recordId },
    });

    const now = 50_000;
    const result = await engine.flush(now);
    expect(result).toEqual({ synced: 0, failed: 1 });

    const row = await testDb.sync_queue.where('recordId').equals(recordId).first();
    expect(row?.status).toBe('failed');
    expect(row?.retryCount).toBe(1);
    expect(row?.nextRetryAt).toBe(now + 1000);
    expect(row?.lastError).toBe('Jaringan terputus');
  });
});
