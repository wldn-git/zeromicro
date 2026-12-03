import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SheetsHttpError } from './client';
import { SheetsOfflineDB, type Job } from './db';
import {
  MAX_BACKOFF_MS,
  STUCK_SENDING_MS,
  SYNCED_RETENTION_MS,
  SyncQueue,
  classifySyncError,
  computeExponentialBackoffMs,
} from './syncQueue';

describe('Sheets SyncQueue (7 skenario offline-first)', () => {
  let db: SheetsOfflineDB;
  let queue: SyncQueue;

  beforeEach(() => {
    db = new SheetsOfflineDB(`SyncQueue7-${crypto.randomUUID()}`);
    // randomFn = 0.5 -> jitter +10% deterministik
    queue = new SyncQueue({ db, randomFn: () => 0.5 });
  });

  it('1. Offline: enqueue menulis job + foto dalam satu transaksi dan error jaringan menahan job tetap pending', async () => {
    const job = await queue.enqueue({
      type: 'action',
      payload: { household_id: 'hh-rt03-01', jenis_aksi: 'tas_belanja' },
      photo: {
        dataUrl: 'data:image/jpeg;base64,AAAA',
        mimeType: 'image/jpeg',
        sizeBytes: 12000,
      },
      createdAt: 1000,
    });

    expect(job.id).toBeTruthy();
    expect(job.photoId).toBeTruthy();
    expect(await db.queue.count()).toBe(1);
    expect(await db.photos.count()).toBe(1);

    const res = await queue.flush(
      {
        uploadPhoto: async () => {
          throw new TypeError('Failed to fetch');
        },
        submitJob: async () => {},
      },
      10_000
    );

    expect(res).toMatchObject({ synced: 0, deferred: 1, failed: 0 });
    const updated = await queue.getJob(job.id);
    expect(updated?.status).toBe('pending');
    expect(updated?.attempts).toBe(1);
    // 1000ms + 10% jitter = 1100ms
    expect(updated?.nextTryAt).toBe(11_100);
  });

  it('2. Kembali online: flush setelah nextTryAt tercapai mengirim job berurutan createdAt hingga synced', async () => {
    const order: string[] = [];
    const job2 = await queue.enqueue({
      id: 'job-2',
      type: 'action',
      payload: { seq: 2 },
      createdAt: 2000,
    });
    const job1 = await queue.enqueue({
      id: 'job-1',
      type: 'action',
      payload: { seq: 1 },
      createdAt: 1000,
    });

    // Offline dulu di t=5_000
    await queue.flush(
      {
        uploadPhoto: async () => '',
        submitJob: async () => {
          throw new Error('Network offline');
        },
      },
      5_000
    );

    // Kembali online di t=7_000 (melewati nextTryAt 6_100)
    const res = await queue.flush(
      {
        uploadPhoto: async () => '',
        submitJob: async (j: Job) => {
          order.push(j.id);
        },
      },
      7_000
    );

    expect(res).toMatchObject({ synced: 2, deferred: 0, failed: 0 });
    expect(order).toEqual([job1.id, job2.id]);
    expect((await queue.getJob(job1.id))?.status).toBe('synced');
    expect((await queue.getJob(job2.id))?.status).toBe('synced');
  });

  it('3. Gagal setelah upload foto (resumable): retry berikutnya tidak mengunggah ulang foto', async () => {
    const job = await queue.enqueue({
      type: 'action',
      payload: { household_id: 'hh-rt03-01', jenis_aksi: 'tumbler' },
      photo: {
        dataUrl: 'data:image/jpeg;base64,BBBB',
        mimeType: 'image/jpeg',
        sizeBytes: 15000,
      },
      createdAt: 1000,
    });

    const uploadPhoto = vi.fn(
      async () => 'https://drive.google.com/uc?id=photo-resumable'
    );
    let submitCalls = 0;
    const submitJob = vi.fn(async (j: Job) => {
      submitCalls += 1;
      if (submitCalls === 1) {
        throw new SheetsHttpError('Service Unavailable', 503);
      }
      expect(j.uploadedUrl).toBe('https://drive.google.com/uc?id=photo-resumable');
      expect(j.payload.foto_url).toBe(
        'https://drive.google.com/uc?id=photo-resumable'
      );
    });

    // Percobaan 1: upload foto sukses, submit gagal 503
    const first = await queue.flush({ uploadPhoto, submitJob }, 20_000);
    expect(first).toMatchObject({ synced: 0, deferred: 1, failed: 0 });
    expect(uploadPhoto).toHaveBeenCalledTimes(1);

    const mid = await queue.getJob(job.id);
    expect(mid?.uploadedUrl).toBe(
      'https://drive.google.com/uc?id=photo-resumable'
    );
    expect(mid?.status).toBe('pending');

    // Percobaan 2: setelah backoff -> uploadPhoto TIDAK dipanggil lagi
    const second = await queue.flush({ uploadPhoto, submitJob }, 25_000);
    expect(second).toMatchObject({ synced: 1, deferred: 0, failed: 0 });
    expect(uploadPhoto).toHaveBeenCalledTimes(1);
    expect(submitJob).toHaveBeenCalledTimes(2);
    expect((await queue.getJob(job.id))?.status).toBe('synced');
  });

  it('4. Duplicate dianggap sukses: error 409 atau pesan duplicate menandai job synced', async () => {
    const job = await queue.enqueue({
      type: 'action',
      payload: { jenis_aksi: 'tas_belanja' },
    });

    const res = await queue.flush(
      {
        uploadPhoto: async () => '',
        submitJob: async () => {
          throw new SheetsHttpError('Duplicate record id', 409);
        },
      },
      10_000
    );

    expect(res).toMatchObject({ synced: 1, deferred: 0, failed: 0 });
    expect((await queue.getJob(job.id))?.status).toBe('synced');
  });

  it('5. Error permanen 4xx menjadi status failed dan tidak di-retry otomatis', async () => {
    const job = await queue.enqueue({
      type: 'action',
      payload: { jenis_aksi: 'tidak_valid' },
    });

    const submitJob = vi.fn(async () => {
      throw new SheetsHttpError('Jenis aksi tidak valid', 400);
    });

    const first = await queue.flush(
      { uploadPhoto: async () => '', submitJob },
      10_000
    );
    expect(first).toMatchObject({ synced: 0, deferred: 0, failed: 1 });
    expect((await queue.getJob(job.id))?.status).toBe('failed');
    expect((await queue.getJob(job.id))?.lastError).toBe(
      'Jenis aksi tidak valid'
    );

    // Flush berikutnya tidak menyentuh job failed
    const second = await queue.flush(
      { uploadPhoto: async () => '', submitJob },
      999_999
    );
    expect(second).toMatchObject({ synced: 0, deferred: 0, failed: 0 });
    expect(submitJob).toHaveBeenCalledTimes(1);

    // Manual retryFailed mengembalikan ke pending
    expect(await queue.retryFailed(job.id)).toBe(1);
    expect((await queue.getJob(job.id))?.status).toBe('pending');
  });

  it('6. Kirim 3x idempoten: enqueue 3x dengan id sama hanya menghasilkan 1 job dan 1 pengiriman', async () => {
    const sameId = crypto.randomUUID();
    await queue.enqueue({
      id: sameId,
      type: 'observation',
      payload: { rt: 'RT 03', jumlah_partikel: 12 },
    });
    await queue.enqueue({
      id: sameId,
      type: 'observation',
      payload: { rt: 'RT 03', jumlah_partikel: 12 },
    });
    await queue.enqueue({
      id: sameId,
      type: 'observation',
      payload: { rt: 'RT 03', jumlah_partikel: 12 },
    });

    expect(await db.queue.count()).toBe(1);

    const submitJob = vi.fn(async () => {});
    const res = await queue.flush(
      { uploadPhoto: async () => '', submitJob },
      10_000
    );
    expect(res).toMatchObject({ synced: 1, deferred: 0, failed: 0 });
    expect(submitJob).toHaveBeenCalledTimes(1);
  });

  it('7. Dua flush bersamaan terkunci oleh navigator.locks sehingga job hanya dikirim 1 kali', async () => {
    let lockHeld = false;
    const mockLocks = {
      async request<T>(
        _name: string,
        options: { ifAvailable?: boolean },
        cb: (lock: unknown | null) => Promise<T>
      ): Promise<T> {
        if (lockHeld && options.ifAvailable) {
          return cb(null);
        }
        lockHeld = true;
        try {
          return await cb({ name: _name });
        } finally {
          lockHeld = false;
        }
      },
    };

    const lockedQueue = new SyncQueue({
      db,
      locks: mockLocks,
      randomFn: () => 0,
    });

    await lockedQueue.enqueue({
      type: 'action',
      payload: { jenis_aksi: 'wadah_makan' },
    });

    const submitJob = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 40));
    });

    const [r1, r2] = await Promise.all([
      lockedQueue.flush({ uploadPhoto: async () => '', submitJob }, 10_000),
      lockedQueue.flush({ uploadPhoto: async () => '', submitJob }, 10_000),
    ]);

    expect(submitJob).toHaveBeenCalledTimes(1);
    expect(r1.synced + r2.synced).toBe(1);
    expect([r1.skippedLock, r2.skippedLock].filter(Boolean)).toHaveLength(1);

    // Pastikan batas maksimum backoff + jitter adalah 5 menit (300_000ms)
    expect(computeExponentialBackoffMs(20, () => 1)).toBe(MAX_BACKOFF_MS);
  });

  it('8. Recovery job tersangkut di sending > 2 menit, cleanup foto pasca-synced, & klasifikasi error lock/kuota', async () => {
    // K6: error lock / kuota Apps Script harus transient, bukan permanent
    expect(
      classifySyncError(new SheetsHttpError('Could not obtain lock', 503))
    ).toBe('transient');
    expect(
      classifySyncError(new Error('Service invoked too many times for one day'))
    ).toBe('transient');

    // T3: job tersangkut di 'sending' lebih dari 2 menit
    const job = await queue.enqueue({
      type: 'action',
      payload: { jenis_aksi: 'tas_belanja' },
      photo: {
        dataUrl: 'data:image/jpeg;base64,CCCC',
        mimeType: 'image/jpeg',
        sizeBytes: 9000,
      },
      createdAt: 1000,
    });

    await db.queue.update(job.id, {
      status: 'sending',
      sendingStartedAt: 1000,
    });

    const submitJob = vi.fn(async () => {});
    const nowAfterStuck = 1000 + STUCK_SENDING_MS + 1000;
    const res = await queue.flush(
      {
        uploadPhoto: async () => 'https://drive.google.com/thumbnail?id=1&sz=w800',
        submitJob,
      },
      nowAfterStuck
    );

    expect(res).toMatchObject({ synced: 1, deferred: 0, failed: 0 });
    expect(submitJob).toHaveBeenCalledTimes(1);
    expect((await queue.getJob(job.id))?.status).toBe('synced');

    // T4: foto lokal otomatis terhapus setelah synced
    expect(await db.photos.count()).toBe(0);

    // T4: job synced lebih lama dari 7 hari dipangkas
    const pruned = await queue.pruneOldSyncedJobs(
      nowAfterStuck + SYNCED_RETENTION_MS + 1000
    );
    expect(pruned).toBe(1);
    expect(await db.queue.count()).toBe(0);
  });
});
