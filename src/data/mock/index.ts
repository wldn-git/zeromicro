import { ACTION_POINTS } from '../../domain/gamification';
import { buildSeedData } from '../../repositories/seed';
import type { DataRepos } from '../repo';
import type {
  Action,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  Observation,
  PointsLedger,
} from '../types';

export interface MockRepoOptions {
  /** Simulasi latensi jaringan dalam ms (default: 150ms). */
  delayMs?: number;
  /** Tanggal referensi WIB (YYYY-MM-DD) untuk determinisme seed. */
  referenceDateWib?: string;
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Implementasi Repository in-memory dari data seed dengan simulasi delay 150ms.
 */
export function createMockDataRepos(options: MockRepoOptions = {}): DataRepos {
  const delayMs = options.delayMs ?? 150;
  const seed = buildSeedData(options.referenceDateWib);

  const households: Household[] = seed.households.map((h) => ({ ...h }));
  const actions: Action[] = seed.actions.map((a) => ({ ...a }));
  const points: PointsLedger[] = seed.points_ledger.map((p) => ({ ...p }));
  const challenges: Challenge[] = seed.challenges.map((c) => ({ ...c }));
  const badges: Badge[] = seed.badges.map((b) => ({ ...b }));
  const observations: Observation[] = seed.observations.map((o) => ({ ...o }));
  const config: ConfigItem[] = seed.config.map((c) => ({ ...c }));

  return {
    households: {
      async list(filter) {
        await wait(delayMs);
        const rows =
          filter?.rt && filter.rt !== 'Semua RT'
            ? households.filter((h) => h.rt === filter.rt)
            : households;
        return rows.map((h) => ({ ...h }));
      },
      async getById(id) {
        await wait(delayMs);
        const found = households.find((h) => h.id === id);
        return found ? { ...found } : undefined;
      },
    },

    actions: {
      async list(filter) {
        await wait(delayMs);
        let rows = actions;
        if (filter?.householdId) {
          rows = rows.filter((a) => a.household_id === filter.householdId);
        }
        if (filter?.rt && filter.rt !== 'Semua RT') {
          const rtHh = new Set(
            households.filter((h) => h.rt === filter.rt).map((h) => h.id)
          );
          rows = rows.filter((a) => rtHh.has(a.household_id));
        }
        return rows
          .map((a) => ({ ...a }))
          .sort((a, b) => b.created_at.localeCompare(a.created_at));
      },

      async submit(input) {
        await wait(delayMs);
        const id = input.id ?? crypto.randomUUID();
        const existing = actions.find((a) => a.id === id);
        if (existing) {
          return { ...existing };
        }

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
        actions.push(record);
        return { ...record };
      },

      async review(input) {
        await wait(delayMs);
        const idx = actions.findIndex((a) => a.id === input.action_id);
        if (idx === -1) {
          throw new Error('Data aksi tidak ditemukan.');
        }

        const current = actions[idx];
        const updated: Action = {
          ...current,
          status: input.decision,
          verifier_id: input.verifier_id,
          alasan_tolak:
            input.decision === 'rejected' ? input.alasan_tolak : undefined,
        };
        actions[idx] = updated;

        if (input.decision === 'approved') {
          const alreadyAwarded = points.some(
            (p) => p.ref_action_id === current.id
          );
          if (!alreadyAwarded) {
            points.push({
              id: crypto.randomUUID(),
              household_id: current.household_id,
              tanggal: current.tanggal,
              alasan: 'Aksi pengurangan plastik disetujui',
              poin: ACTION_POINTS[current.jenis_aksi] ?? 10,
              ref_action_id: current.id,
            });
          }
        }

        return { ...updated };
      },
    },

    observations: {
      async list(filter) {
        await wait(delayMs);
        let rows = observations;
        if (filter?.rt && filter.rt !== 'Semua RT') {
          rows = rows.filter((o) => o.rt === filter.rt);
        }
        if (filter?.jenis) {
          rows = rows.filter((o) => o.jenis === filter.jenis);
        }
        return rows
          .map((o) => ({ ...o }))
          .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
      },

      async submit(input) {
        await wait(delayMs);
        const id = input.id ?? crypto.randomUUID();
        const existing = observations.find((o) => o.id === id);
        if (existing) {
          return { ...existing };
        }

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
        observations.push(record);
        return { ...record };
      },
    },

    points: {
      async list(filter) {
        await wait(delayMs);
        let rows = points;
        if (filter?.householdId) {
          rows = rows.filter((p) => p.household_id === filter.householdId);
        }
        if (filter?.rt && filter.rt !== 'Semua RT') {
          const rtHh = new Set(
            households.filter((h) => h.rt === filter.rt).map((h) => h.id)
          );
          rows = rows.filter((p) => rtHh.has(p.household_id));
        }
        return rows.map((p) => ({ ...p }));
      },
    },

    challenges: {
      async list() {
        await wait(delayMs);
        return challenges.map((c) => ({ ...c }));
      },
      async getCurrent(weekStartMonday) {
        await wait(delayMs);
        const found =
          challenges.find((c) => c.minggu_mulai === weekStartMonday) ??
          challenges[0];
        return found ? { ...found } : undefined;
      },
    },

    badges: {
      async list(filter) {
        await wait(delayMs);
        const rows = filter?.householdId
          ? badges.filter((b) => b.household_id === filter.householdId)
          : badges;
        return rows.map((b) => ({ ...b }));
      },
      async grant(input) {
        await wait(delayMs);
        const id = input.id ?? crypto.randomUUID();
        const existing = badges.find((b) => b.id === id);
        if (existing) {
          return { ...existing };
        }
        const record: Badge = {
          id,
          household_id: input.household_id,
          kode_lencana: input.kode_lencana,
          tanggal: input.tanggal,
          diberikan_oleh: input.diberikan_oleh,
        };
        badges.push(record);
        return { ...record };
      },
    },

    config: {
      async get(kunci) {
        await wait(delayMs);
        return config.find((c) => c.kunci === kunci)?.nilai;
      },
      async list() {
        await wait(delayMs);
        return config.map((c) => ({ ...c }));
      },
    },
  };
}
