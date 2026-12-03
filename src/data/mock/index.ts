import { getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import {
  ACTION_POINTS,
  calculateStreakDays,
  getExactStreakMilestoneBonus,
} from '../../domain/gamification';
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
import { buildSeedData } from './seed';

export interface MockRepoOptions {
  /** Simulasi latensi jaringan dalam ms (default: 150ms). */
  delayMs?: number;
  /** Tanggal referensi WIB (YYYY-MM-DD) untuk determinisme seed. */
  referenceDateWib?: string;
  /** Callback saat jumlah antrean pending offline berubah (opsional). */
  onPendingChange?: (pendingCount: number) => void;
}

function wait(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Implementasi Repository in-memory dari data seed dengan:
 * - simulasi delay default 150ms
 * - pembaruan seed otomatis bila minggu WIB berganti (mencegah demo basi)
 * - idempotensi berdasarkan id & pencegahan review ulang
 * - penambahan bonus seri 3/7/14 hari otomatis ke points_ledger
 */
export function createMockDataRepos(options: MockRepoOptions = {}): DataRepos {
  const delayMs = options.delayMs ?? 150;
  const fixedDate = options.referenceDateWib;

  let currentSeedWeek = '';
  let households: Household[] = [];
  let users: User[] = [];
  let actions: Action[] = [];
  let points: PointsLedger[] = [];
  let challenges: Challenge[] = [];
  let badges: Badge[] = [];
  let observations: Observation[] = [];
  let config: ConfigItem[] = [];
  const localPhotos = new Map<string, LocalPhoto>();
  const pendingOfflineIds = new Set<string>();

  function loadSeed(refDateWib: string): void {
    const seed = buildSeedData(refDateWib);
    currentSeedWeek = getWeekStartMondayWib(refDateWib);
    households = seed.households.map((h) => ({ ...h }));
    users = seed.users.map((u) => ({ ...u }));
    actions = seed.actions.map((a) => ({ ...a }));
    points = seed.points_ledger.map((p) => ({ ...p }));
    challenges = seed.challenges.map((c) => ({ ...c }));
    badges = seed.badges.map((b) => ({ ...b }));
    observations = seed.observations.map((o) => ({ ...o }));
    config = [
      ...seed.config.map((c) => ({ ...c })),
      { kunci: 'seed_week', nilai: currentSeedWeek },
    ];
    localPhotos.clear();
    pendingOfflineIds.clear();
    options.onPendingChange?.(0);
  }

  function ensureFreshSeed(): void {
    const todayWib = fixedDate ?? toWibDateString();
    const activeWeek = getWeekStartMondayWib(todayWib);
    if (!currentSeedWeek || (!fixedDate && currentSeedWeek !== activeWeek)) {
      loadSeed(todayWib);
    }
  }

  // Muat seed awal
  ensureFreshSeed();

  // Simulasi auto-flush offline di mode mock saat kembali online
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      if (pendingOfflineIds.size > 0) {
        pendingOfflineIds.clear();
        options.onPendingChange?.(0);
      }
    });
  }

  return {
    households: {
      async list(filter) {
        ensureFreshSeed();
        await wait(delayMs);
        const rows =
          filter?.rt && filter.rt !== 'Semua RT'
            ? households.filter((h) => h.rt === filter.rt)
            : households;
        return rows.map((h) => ({ ...h }));
      },
      async getById(id) {
        ensureFreshSeed();
        await wait(delayMs);
        const found = households.find((h) => h.id === id);
        return found ? { ...found } : undefined;
      },
    },

    users: {
      // Khusus mode demo/mock: cocokkan id atau kembalikan user demo pertama
      async whoami(token) {
        ensureFreshSeed();
        await wait(delayMs);
        const found = users.find((u) => u.id === token) ?? users[0] ?? null;
        return found ? { ...found } : null;
      },
    },

    actions: {
      async list(filter) {
        ensureFreshSeed();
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
        ensureFreshSeed();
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

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          pendingOfflineIds.add(id);
          options.onPendingChange?.(pendingOfflineIds.size);
        }

        return { ...record };
      },

      async review(input) {
        ensureFreshSeed();
        await wait(delayMs);
        const idx = actions.findIndex((a) => a.id === input.action_id);
        if (idx === -1) {
          throw new Error('Data aksi tidak ditemukan.');
        }

        const current = actions[idx];
        // T2: Aksi yang sudah direview bersifat final (idempoten, tidak boleh ditimpa)
        if (current.status !== 'pending') {
          return { ...current };
        }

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

            // T5: Bonus seri otomatis saat tepat mencapai milestone 3/7/14 hari
            const newStreak = calculateStreakDays(
              actions,
              current.household_id,
              current.tanggal,
              ['approved']
            );
            const milestone = getExactStreakMilestoneBonus(newStreak);
            if (milestone) {
              const bonusId = `bonus-streak-${current.household_id}-${milestone.days}-${current.tanggal}`;
              if (!points.some((p) => p.id === bonusId)) {
                points.push({
                  id: bonusId,
                  household_id: current.household_id,
                  tanggal: current.tanggal,
                  alasan: milestone.label,
                  poin: milestone.bonus,
                });
              }
            }
          }
        }

        return { ...updated };
      },
    },

    observations: {
      async list(filter) {
        ensureFreshSeed();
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
        ensureFreshSeed();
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
        ensureFreshSeed();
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
        ensureFreshSeed();
        await wait(delayMs);
        return challenges.map((c) => ({ ...c }));
      },
      async getCurrent(weekStartMonday) {
        ensureFreshSeed();
        await wait(delayMs);
        const found =
          challenges.find((c) => c.minggu_mulai === weekStartMonday) ??
          challenges[0];
        return found ? { ...found } : undefined;
      },
    },

    badges: {
      async list(filter) {
        ensureFreshSeed();
        await wait(delayMs);
        const rows = filter?.householdId
          ? badges.filter((b) => b.household_id === filter.householdId)
          : badges;
        return rows.map((b) => ({ ...b }));
      },
      async grant(input) {
        ensureFreshSeed();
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
        ensureFreshSeed();
        await wait(delayMs);
        return config.find((c) => c.kunci === kunci)?.nilai;
      },
      async list() {
        ensureFreshSeed();
        await wait(delayMs);
        return config.map((c) => ({ ...c }));
      },
    },

    media: {
      async saveLocalPhoto(photo) {
        localPhotos.set(photo.id, photo);
        return photo;
      },
      async getLocalPhoto(id) {
        return localPhotos.get(id);
      },
      async uploadPhoto(localPhotoId) {
        return localPhotos.get(localPhotoId)?.dataUrl ?? '/icons/icon-192.png';
      },
    },

    async getPendingRecordIds() {
      return new Set(pendingOfflineIds);
    },

    async resetDemoData() {
      loadSeed(fixedDate ?? toWibDateString());
    },
  };
}
