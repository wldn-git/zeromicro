import { ACTION_POINTS } from '../domain/gamification';
import type {
  Action,
  Badge,
  LocalPhoto,
  Observation,
  PointsLedger,
} from '../domain/types';
import type { ZeroMikroDexieDB } from './db';
import type { Repositories } from './interfaces';
import { buildSeedData } from './seed';
import type { SyncEngine } from './syncEngine';

export function createMockRepositories(
  db: ZeroMikroDexieDB,
  syncEngine?: SyncEngine
): Repositories {
  let seedPromise: Promise<void> | null = null;

  async function ensureSeeded(): Promise<void> {
    if (!seedPromise) {
      seedPromise = (async () => {
        const count = await db.households.count();
        if (count > 0) return;

        const seed = buildSeedData();
        await db.transaction(
          'rw',
          [
            db.households,
            db.users,
            db.actions,
            db.points_ledger,
            db.challenges,
            db.badges,
            db.observations,
            db.config,
          ],
          async () => {
            if ((await db.households.count()) > 0) return;
            await db.households.bulkPut(seed.households);
            await db.users.bulkPut(seed.users);
            await db.actions.bulkPut(seed.actions);
            await db.points_ledger.bulkPut(seed.points_ledger);
            await db.challenges.bulkPut(seed.challenges);
            await db.badges.bulkPut(seed.badges);
            await db.observations.bulkPut(seed.observations);
            await db.config.bulkPut(seed.config);
          }
        );
      })();
    }
    return seedPromise;
  }

  return {
    households: {
      async listByRt(rt) {
        await ensureSeeded();
        if (rt && rt !== 'Semua RT') {
          return db.households.where('rt').equals(rt).toArray();
        }
        return db.households.toArray();
      },
      async getById(id) {
        await ensureSeeded();
        return db.households.get(id);
      },
    },

    users: {
      async whoami(token) {
        await ensureSeeded();
        const all = await db.users.toArray();
        return all.find((u) => u.id === token) ?? all[0] ?? null;
      },
      async listByRt(rt) {
        await ensureSeeded();
        if (rt && rt !== 'Semua RT') {
          return db.users.where('rt').equals(rt).toArray();
        }
        return db.users.toArray();
      },
    },

    actions: {
      async list(filter) {
        await ensureSeeded();
        let list = await db.actions.toArray();
        if (filter?.householdId) {
          list = list.filter((a) => a.household_id === filter.householdId);
        }
        if (filter?.rt && filter.rt !== 'Semua RT') {
          const rtHouseholds = new Set(
            (await db.households.where('rt').equals(filter.rt).toArray()).map(
              (h) => h.id
            )
          );
          list = list.filter((a) => rtHouseholds.has(a.household_id));
        }
        return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
      },

      async submit(input) {
        await ensureSeeded();
        const id = input.id ?? crypto.randomUUID();
        const existing = await db.actions.get(id);
        if (existing) return existing;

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
        await db.actions.put(record);
        if (syncEngine) {
          await syncEngine.enqueue({
            entityType: 'action',
            recordId: id,
            localPhotoId: input.local_photo_id,
            payload: record,
          });
          if (typeof navigator === 'undefined' || navigator.onLine) {
            await syncEngine.flush();
          }
        }
        return record;
      },

      async review(input) {
        await ensureSeeded();
        const existing = await db.actions.get(input.action_id);
        if (!existing) {
          throw new Error('Data aksi tidak ditemukan.');
        }

        const updated: Action = {
          ...existing,
          status: input.decision,
          verifier_id: input.verifier_id,
          alasan_tolak:
            input.decision === 'rejected' ? input.alasan_tolak : undefined,
        };

        await db.transaction('rw', [db.actions, db.points_ledger], async () => {
          await db.actions.put(updated);

          if (input.decision === 'approved') {
            const existingPoint = await db.points_ledger
              .where('ref_action_id')
              .equals(existing.id)
              .first();

            if (!existingPoint) {
              const ledgerEntry: PointsLedger = {
                id: crypto.randomUUID(),
                household_id: existing.household_id,
                tanggal: existing.tanggal,
                alasan: 'Aksi pengurangan plastik disetujui',
                poin: ACTION_POINTS[existing.jenis_aksi] ?? 10,
                ref_action_id: existing.id,
              };
              await db.points_ledger.put(ledgerEntry);
            }
          }
        });

        return updated;
      },
    },

    pointsLedger: {
      async list(filter) {
        await ensureSeeded();
        let list = await db.points_ledger.toArray();
        if (filter?.householdId) {
          list = list.filter((p) => p.household_id === filter.householdId);
        }
        if (filter?.rt && filter.rt !== 'Semua RT') {
          const rtHouseholds = new Set(
            (await db.households.where('rt').equals(filter.rt).toArray()).map(
              (h) => h.id
            )
          );
          list = list.filter((p) => rtHouseholds.has(p.household_id));
        }
        return list;
      },
    },

    challenges: {
      async getCurrent(weekStartMonday) {
        await ensureSeeded();
        const found = await db.challenges
          .where('minggu_mulai')
          .equals(weekStartMonday)
          .first();
        if (found) return found;
        return db.challenges.toCollection().first();
      },
      async list() {
        await ensureSeeded();
        return db.challenges.toArray();
      },
    },

    badges: {
      async list(filter) {
        await ensureSeeded();
        if (filter?.householdId) {
          return db.badges
            .where('household_id')
            .equals(filter.householdId)
            .toArray();
        }
        return db.badges.toArray();
      },
      async grant(input) {
        await ensureSeeded();
        const id = input.id ?? crypto.randomUUID();
        const existing = await db.badges.get(id);
        if (existing) return existing;

        const badge: Badge = {
          id,
          household_id: input.household_id,
          kode_lencana: input.kode_lencana,
          tanggal: input.tanggal,
          diberikan_oleh: input.diberikan_oleh,
        };
        await db.badges.put(badge);
        return badge;
      },
    },

    observations: {
      async list(filter) {
        await ensureSeeded();
        let list = await db.observations.toArray();
        if (filter?.rt && filter.rt !== 'Semua RT') {
          list = list.filter((o) => o.rt === filter.rt);
        }
        if (filter?.jenis) {
          list = list.filter((o) => o.jenis === filter.jenis);
        }
        return list.sort((a, b) => b.tanggal.localeCompare(a.tanggal));
      },

      async submit(input) {
        await ensureSeeded();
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
          foto_url: input.foto_url ?? '/icons/icon-192.png',
          local_photo_id: input.local_photo_id,
          status: 'pending',
          tanggal: input.tanggal,
        };
        await db.observations.put(record);
        return record;
      },
    },

    config: {
      async get(kunci) {
        await ensureSeeded();
        const row = await db.config.get(kunci);
        return row?.nilai;
      },
      async list() {
        await ensureSeeded();
        return db.config.toArray();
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
        return photo?.dataUrl ?? '/icons/icon-192.png';
      },
    },
  };
}
