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
} from '../domain/types';
import type { ZeroMikroDexieDB } from './db';
import type { Repositories } from './interfaces';
import type { SyncEngine } from './syncEngine';

interface AppsScriptResponse<T> {
  ok: boolean;
  data: T;
  error?: string;
}

export interface SheetsRepoOptions {
  apiUrl: string;
  getToken: () => string;
  db: ZeroMikroDexieDB;
  syncEngine: SyncEngine;
}

export async function callAppsScriptGet<T>(
  apiUrl: string,
  action: string,
  token: string,
  params: Record<string, string> = {}
): Promise<T> {
  const url = new URL(apiUrl);
  url.searchParams.set('action', action);
  url.searchParams.set('token', token);
  for (const [k, v] of Object.entries(params)) {
    if (v) url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), { method: 'GET' });
  const json = (await res.json()) as AppsScriptResponse<T>;
  if (!json.ok) {
    throw new Error(json.error ?? 'Gagal memuat data dari server.');
  }
  return json.data;
}

export async function callAppsScriptPost<T>(
  apiUrl: string,
  action: string,
  token: string,
  payload: unknown
): Promise<T> {
  // Memakai text/plain;charset=utf-8 untuk menghindari CORS preflight OPTIONS di Google Apps Script
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, payload }),
  });
  const json = (await res.json()) as AppsScriptResponse<T>;
  if (!json.ok) {
    throw new Error(json.error ?? 'Gagal mengirim data ke server.');
  }
  return json.data;
}

export function createSheetsRepositories(
  options: SheetsRepoOptions
): Repositories {
  const { apiUrl, getToken, db, syncEngine } = options;

  return {
    households: {
      async listByRt(rt) {
        try {
          const data = await callAppsScriptGet<Household[]>(
            apiUrl,
            'listHouseholds',
            getToken(),
            rt ? { rt } : {}
          );
          await db.households.bulkPut(data);
          return data;
        } catch {
          if (rt && rt !== 'Semua RT') {
            return db.households.where('rt').equals(rt).toArray();
          }
          return db.households.toArray();
        }
      },
      async getById(id) {
        return db.households.get(id);
      },
    },

    users: {
      async whoami(token) {
        return callAppsScriptGet<User | null>(apiUrl, 'whoami', token);
      },
      async listByRt(rt) {
        if (rt && rt !== 'Semua RT') {
          return db.users.where('rt').equals(rt).toArray();
        }
        return db.users.toArray();
      },
    },

    actions: {
      async list(filter) {
        try {
          const data = await callAppsScriptGet<Action[]>(
            apiUrl,
            'listActions',
            getToken(),
            {
              ...(filter?.householdId ? { householdId: filter.householdId } : {}),
              ...(filter?.rt ? { rt: filter.rt } : {}),
            }
          );
          await db.actions.bulkPut(data);
          return data;
        } catch {
          return db.actions.toArray();
        }
      },

      async submit(input) {
        const id = input.id ?? crypto.randomUUID();
        const existing = await db.actions.get(id);
        if (existing) return existing;

        const record: Action = {
          id,
          household_id: input.household_id,
          tanggal: input.tanggal,
          jenis_aksi: input.jenis_aksi,
          catatan: input.catatan,
          foto_url: input.foto_url ?? '',
          local_photo_id: input.local_photo_id,
          status: 'pending',
          created_at: new Date().toISOString(),
        };

        await db.actions.put(record);
        await syncEngine.enqueue({
          entityType: 'action',
          recordId: id,
          localPhotoId: input.local_photo_id,
          payload: record,
        });
        if (typeof navigator === 'undefined' || navigator.onLine) {
          void syncEngine.flush();
        }
        return record;
      },

      async review(input) {
        return callAppsScriptPost<Action>(
          apiUrl,
          'reviewAction',
          getToken(),
          input
        );
      },
    },

    pointsLedger: {
      async list(filter) {
        try {
          const data = await callAppsScriptGet<PointsLedger[]>(
            apiUrl,
            'listPointsLedger',
            getToken(),
            filter?.householdId ? { householdId: filter.householdId } : {}
          );
          await db.points_ledger.bulkPut(data);
          return data;
        } catch {
          return db.points_ledger.toArray();
        }
      },
    },

    challenges: {
      async getCurrent(weekStartMonday) {
        return db.challenges
          .where('minggu_mulai')
          .equals(weekStartMonday)
          .first();
      },
      async list() {
        try {
          return await callAppsScriptGet<Challenge[]>(
            apiUrl,
            'listChallenges',
            getToken()
          );
        } catch {
          return db.challenges.toArray();
        }
      },
    },

    badges: {
      async list(filter) {
        try {
          const data = await callAppsScriptGet<Badge[]>(
            apiUrl,
            'listBadges',
            getToken()
          );
          await db.badges.bulkPut(data);
          return filter?.householdId
            ? data.filter((b) => b.household_id === filter.householdId)
            : data;
        } catch {
          return db.badges.toArray();
        }
      },

      async grant(input) {
        const id = input.id ?? crypto.randomUUID();
        const badge: Badge = {
          id,
          household_id: input.household_id,
          kode_lencana: input.kode_lencana,
          tanggal: input.tanggal,
          diberikan_oleh: input.diberikan_oleh,
        };
        await db.badges.put(badge);
        await syncEngine.enqueue({
          entityType: 'badge',
          recordId: id,
          payload: badge,
        });
        if (typeof navigator === 'undefined' || navigator.onLine) {
          void syncEngine.flush();
        }
        return badge;
      },
    },

    observations: {
      async list(filter) {
        try {
          const data = await callAppsScriptGet<Observation[]>(
            apiUrl,
            'listObservations',
            getToken(),
            {
              ...(filter?.rt ? { rt: filter.rt } : {}),
              ...(filter?.jenis ? { jenis: filter.jenis } : {}),
            }
          );
          await db.observations.bulkPut(data);
          return data;
        } catch {
          return db.observations.toArray();
        }
      },

      async submit(input) {
        const id = input.id ?? crypto.randomUUID();
        const existing = await db.observations.get(id);
        if (existing) return existing;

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
          foto_url: input.foto_url ?? '',
          local_photo_id: input.local_photo_id,
          status: 'pending',
          tanggal: input.tanggal,
        };

        await db.observations.put(record);
        await syncEngine.enqueue({
          entityType: 'observation',
          recordId: id,
          localPhotoId: input.local_photo_id,
          payload: record,
        });
        if (typeof navigator === 'undefined' || navigator.onLine) {
          void syncEngine.flush();
        }
        return record;
      },
    },

    config: {
      async get(kunci) {
        const row = await db.config.get(kunci);
        return row?.nilai;
      },
      async list() {
        try {
          const data = await callAppsScriptGet<ConfigItem[]>(
            apiUrl,
            'listConfig',
            getToken()
          );
          await db.config.bulkPut(data);
          return data;
        } catch {
          return db.config.toArray();
        }
      },
    },

    media: {
      async saveLocalPhoto(photo: LocalPhoto) {
        await db.local_photos.put(photo);
        return photo;
      },
      async getLocalPhoto(id) {
        return db.local_photos.get(id);
      },
      async uploadPhoto(localPhotoId) {
        const photo = await db.local_photos.get(localPhotoId);
        if (!photo) {
          throw new Error('Foto lokal tidak ditemukan.');
        }
        const res = await callAppsScriptPost<{ url: string }>(
          apiUrl,
          'uploadPhoto',
          getToken(),
          {
            id: photo.id,
            mimeType: photo.mimeType,
            dataUrl: photo.dataUrl,
          }
        );
        return res.url;
      },
    },
  };
}
