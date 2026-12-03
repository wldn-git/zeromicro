import type { DataRepos } from '../repo';
import type {
  Action,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  LocalPhoto,
  Observation,
  PointsLedger,
  User,
} from '../types';
import { createSheetsClient, type SheetsClient } from './client';
import type { Job, StoredPhoto } from './db';
import { SyncQueue, type FlushHandlers } from './syncQueue';

export interface SheetsReposOptions {
  client: SheetsClient;
  apiUrl?: string;
  syncQueue?: SyncQueue;
  /** Menentukan apakah langsung mencoba flush saat submit (default: navigator.onLine). */
  isOnline?: () => boolean;
}

const SYNC_ACTION_MAP = {
  action: 'submitAction',
  observation: 'submitObservation',
  badge: 'grantBadge',
} as const;

export function createSheetsFlushHandlers(client: SheetsClient): FlushHandlers {
  return {
    async uploadPhoto(photo: StoredPhoto): Promise<string> {
      const res = await client.post<{ url: string }>('uploadPhoto', {
        id: photo.id,
        mimeType: photo.mimeType,
        dataUrl: photo.dataUrl,
      });
      return res.url;
    },
    async submitJob(job: Job): Promise<void> {
      await client.post(SYNC_ACTION_MAP[job.type], job.payload);
    },
  };
}

export function createSheetsDataRepos(options: SheetsReposOptions): DataRepos {
  const { client } = options;
  const syncQueue = options.syncQueue ?? new SyncQueue();
  const handlers = createSheetsFlushHandlers(client);
  const checkOnline =
    options.isOnline ??
    (() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  const flushIfOnline = async (): Promise<void> => {
    if (checkOnline()) {
      await syncQueue.flush(handlers);
    }
  };

  return {
    households: {
      async list(filter) {
        return client.post<Household[]>('listHouseholds', filter ?? {});
      },
      async getById(id) {
        const list = await client.post<Household[]>('listHouseholds', {});
        return list.find((h) => h.id === id);
      },
    },

    users: {
      async whoami(token) {
        if (options.apiUrl) {
          const authClient = createSheetsClient({
            apiUrl: options.apiUrl,
            getToken: () => token,
          });
          return authClient.post<User | null>('whoami', {});
        }
        return client.post<User | null>('whoami', {});
      },
    },

    actions: {
      async list(filter) {
        return client.post<Action[]>('listActions', filter ?? {});
      },

      async submit(input) {
        const id = input.id ?? crypto.randomUUID();
        const storedPhoto = input.local_photo_id
          ? await syncQueue.getPhoto(input.local_photo_id)
          : undefined;

        const record: Action = {
          id,
          household_id: input.household_id,
          tanggal: input.tanggal,
          jenis_aksi: input.jenis_aksi,
          catatan: input.catatan,
          foto_url: input.foto_url ?? '/icons/icon-192.png',
          local_photo_id: input.local_photo_id,
          status: 'pending',
          created_at: new Date().toISOString(),
        };

        await syncQueue.enqueue({
          id,
          type: 'action',
          payload: record as unknown as Record<string, unknown>,
          photo: storedPhoto
            ? {
                id: storedPhoto.id,
                dataUrl: storedPhoto.dataUrl,
                mimeType: storedPhoto.mimeType,
                sizeBytes: storedPhoto.sizeBytes,
              }
            : undefined,
        });
        await flushIfOnline();
        return record;
      },

      async review(input) {
        return client.post<Action>('reviewAction', input);
      },
    },

    observations: {
      async list(filter) {
        return client.post<Observation[]>('listObservations', filter ?? {});
      },

      async submit(input) {
        const id = input.id ?? crypto.randomUUID();
        const storedPhoto = input.local_photo_id
          ? await syncQueue.getPhoto(input.local_photo_id)
          : undefined;

        const record: Observation = {
          id,
          rt: input.rt,
          jenis: input.jenis,
          lat: input.lat,
          lng: input.lng,
          jumlah_partikel: input.jumlah_partikel,
          dominasi: input.dominasi,
          pm25: input.pm25,
          lokasi_catatan: input.lokasi_catatan,
          foto_url: input.foto_url ?? '/icons/icon-192.png',
          local_photo_id: input.local_photo_id,
          status: 'pending',
          tanggal: input.tanggal,
        };

        await syncQueue.enqueue({
          id,
          type: 'observation',
          payload: record as unknown as Record<string, unknown>,
          photo: storedPhoto
            ? {
                id: storedPhoto.id,
                dataUrl: storedPhoto.dataUrl,
                mimeType: storedPhoto.mimeType,
                sizeBytes: storedPhoto.sizeBytes,
              }
            : undefined,
        });
        await flushIfOnline();
        return record;
      },
    },

    points: {
      async list(filter) {
        return client.post<PointsLedger[]>('listPointsLedger', filter ?? {});
      },
    },

    challenges: {
      async list() {
        return client.post<Challenge[]>('listChallenges', {});
      },
      async getCurrent(weekStartMonday) {
        const list = await client.post<Challenge[]>('listChallenges', {});
        return list.find((c) => c.minggu_mulai === weekStartMonday) ?? list[0];
      },
    },

    badges: {
      async list(filter) {
        const list = await client.post<Badge[]>('listBadges', filter ?? {});
        return filter?.householdId
          ? list.filter((b) => b.household_id === filter.householdId)
          : list;
      },

      async grant(input) {
        const id = input.id ?? crypto.randomUUID();
        const record: Badge = {
          id,
          household_id: input.household_id,
          kode_lencana: input.kode_lencana,
          tanggal: input.tanggal,
          diberikan_oleh: input.diberikan_oleh,
        };

        await syncQueue.enqueue({
          id,
          type: 'badge',
          payload: record as unknown as Record<string, unknown>,
        });
        await flushIfOnline();
        return record;
      },
    },

    config: {
      async get(kunci) {
        const list = await client.post<ConfigItem[]>('listConfig', {});
        return list.find((c) => c.kunci === kunci)?.nilai;
      },
      async list() {
        return client.post<ConfigItem[]>('listConfig', {});
      },
    },

    media: {
      async saveLocalPhoto(photo: LocalPhoto) {
        await syncQueue.savePhoto({
          id: photo.id,
          dataUrl: photo.dataUrl,
          mimeType: photo.mimeType,
          sizeBytes: photo.sizeBytes,
          createdAt: Date.now(),
        });
        return photo;
      },
      async getLocalPhoto(id) {
        const found = await syncQueue.getPhoto(id);
        if (!found) return undefined;
        return {
          id: found.id,
          dataUrl: found.dataUrl,
          mimeType: found.mimeType,
          sizeBytes: found.sizeBytes,
          createdAt: new Date(found.createdAt).toISOString(),
        };
      },
      async uploadPhoto(localPhotoId) {
        const photo = await syncQueue.getPhoto(localPhotoId);
        if (!photo) throw new Error('Foto lokal tidak ditemukan.');
        return handlers.uploadPhoto(photo);
      },
    },

    async getPendingRecordIds() {
      return syncQueue.getPendingRecordIds();
    },
  };
}

export { createSheetsClient, SheetsClient, SheetsHttpError } from './client';
export {
  SheetsOfflineDB,
  type Job,
  type JobStatus,
  type JobType,
  type StoredPhoto,
} from './db';
export {
  SyncQueue,
  MAX_BACKOFF_MS,
  STUCK_SENDING_MS,
  SYNCED_RETENTION_MS,
  classifySyncError,
  computeExponentialBackoffMs,
  requestPersistentStorage,
  type EnqueueJobInput,
  type FlushHandlers,
  type SyncCounts,
  type SyncQueueOptions,
} from './syncQueue';
