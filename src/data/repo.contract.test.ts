import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getWeekStartMondayWib } from '../domain/date';
import { ACTION_POINTS, calculateHouseholdPoints } from '../domain/gamification';
import { buildSeedData } from './mock/seed';
import { createMockDataRepos } from './mock';
import type { DataRepos } from './repo';
import {
  SheetsOfflineDB,
  SyncQueue,
  computeExponentialBackoffMs,
  createSheetsClient,
  createSheetsDataRepos,
} from './sheets';
import type { Action, Badge, Observation, PointsLedger } from './types';

const REF_DATE = '2026-12-04'; // Jumat

/**
 * Simulasi server Google Apps Script (in-memory) untuk menjalankan contract test
 * yang sama persis terhadap implementasi SheetsRepo.
 */
function createFakeAppsScriptFetch(referenceDateWib: string): typeof fetch {
  const seed = buildSeedData(referenceDateWib);
  const households = seed.households.map((h) => ({ ...h }));
  const actions: Action[] = seed.actions.map((a) => ({ ...a }));
  const points: PointsLedger[] = seed.points_ledger.map((p) => ({ ...p }));
  const challenges = seed.challenges.map((c) => ({ ...c }));
  const badges: Badge[] = seed.badges.map((b) => ({ ...b }));
  const observations: Observation[] = seed.observations.map((o) => ({ ...o }));
  const config = seed.config.map((c) => ({ ...c }));

  const fakeFetch: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as {
      action: string;
      token: string;
      payload: Record<string, unknown>;
    };

    const ok = (data: unknown) =>
      new Response(JSON.stringify({ ok: true, data }), { status: 200 });
    const fail = (error: string) =>
      new Response(JSON.stringify({ ok: false, data: null, error }), {
        status: 200,
      });

    const p = body.payload ?? {};

    switch (body.action) {
      case 'listHouseholds': {
        const rt = p.rt as string | undefined;
        const rows =
          rt && rt !== 'Semua RT'
            ? households.filter((h) => h.rt === rt)
            : households;
        return ok(rows);
      }
      case 'listActions': {
        let rows = [...actions];
        if (p.householdId) {
          rows = rows.filter((a) => a.household_id === p.householdId);
        }
        if (p.rt && p.rt !== 'Semua RT') {
          const rtSet = new Set(
            households.filter((h) => h.rt === p.rt).map((h) => h.id)
          );
          rows = rows.filter((a) => rtSet.has(a.household_id));
        }
        return ok(rows.sort((a, b) => b.created_at.localeCompare(a.created_at)));
      }
      case 'submitAction': {
        const incoming = p as unknown as Action;
        const existing = actions.find((a) => a.id === incoming.id);
        if (existing) return ok(existing);
        actions.push({ ...incoming, status: 'pending' });
        return ok(incoming);
      }
      case 'reviewAction': {
        const actionId = String(p.action_id);
        const decision = p.decision as 'approved' | 'rejected';
        const idx = actions.findIndex((a) => a.id === actionId);
        if (idx === -1) return fail('Data aksi tidak ditemukan.');
        const current = actions[idx];
        if (current.status !== 'pending') return ok(current);
        const updated: Action = {
          ...current,
          status: decision,
          verifier_id: String(p.verifier_id ?? ''),
          alasan_tolak:
            decision === 'rejected' ? String(p.alasan_tolak ?? '') : undefined,
        };
        actions[idx] = updated;
        if (decision === 'approved') {
          const existsPoint = points.some((pt) => pt.ref_action_id === current.id);
          if (!existsPoint) {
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
        return ok(updated);
      }
      case 'listPointsLedger': {
        let rows = [...points];
        if (p.householdId) {
          rows = rows.filter((pt) => pt.household_id === p.householdId);
        }
        if (p.rt && p.rt !== 'Semua RT') {
          const rtSet = new Set(
            households.filter((h) => h.rt === p.rt).map((h) => h.id)
          );
          rows = rows.filter((pt) => rtSet.has(pt.household_id));
        }
        return ok(rows);
      }
      case 'listChallenges':
        return ok(challenges);
      case 'listBadges': {
        const hh = p.householdId as string | undefined;
        return ok(hh ? badges.filter((b) => b.household_id === hh) : badges);
      }
      case 'grantBadge': {
        const incoming = p as unknown as Badge;
        const existing = badges.find((b) => b.id === incoming.id);
        if (existing) return ok(existing);
        badges.push({ ...incoming });
        return ok(incoming);
      }
      case 'listObservations': {
        let rows = [...observations];
        if (p.rt && p.rt !== 'Semua RT') {
          rows = rows.filter((o) => o.rt === p.rt);
        }
        if (p.jenis) {
          rows = rows.filter((o) => o.jenis === p.jenis);
        }
        return ok(rows.sort((a, b) => b.tanggal.localeCompare(a.tanggal)));
      }
      case 'submitObservation': {
        const incoming = p as unknown as Observation;
        const existing = observations.find((o) => o.id === incoming.id);
        if (existing) return ok(existing);
        observations.push({ ...incoming, status: 'pending' });
        return ok(incoming);
      }
      case 'listConfig':
        return ok(config);
      default:
        return fail(`Unknown action: ${body.action}`);
    }
  };

  return fakeFetch;
}

function makeRepos(mode: 'mock' | 'sheets'): DataRepos {
  if (mode === 'mock') {
    return createMockDataRepos({ delayMs: 0, referenceDateWib: REF_DATE });
  }
  const client = createSheetsClient({
    apiUrl: 'https://script.google.com/macros/s/test/exec',
    getToken: () => 'test-token',
    fetchImpl: createFakeAppsScriptFetch(REF_DATE),
  });
  const queueDb = new SheetsOfflineDB(`ContractSync-${crypto.randomUUID()}`);
  const syncQueue = new SyncQueue({ db: queueDb, randomFn: () => 0 });
  return createSheetsDataRepos({
    client,
    syncQueue,
    isOnline: () => true,
  });
}

describe.each(['mock', 'sheets'] as const)(
  'Repository Contract Tests (%s)',
  (mode) => {
    let repos: DataRepos;

    beforeEach(() => {
      repos = makeRepos(mode);
    });

    it('HouseholdRepo mengembalikan 25 KK untuk RT 03 dan menemukan Keluarga Pak Jawin', async () => {
      const rt03 = await repos.households.list({ rt: 'RT 03' });
      expect(rt03).toHaveLength(25);

      const jawin = await repos.households.getById('hh-rt03-01');
      expect(jawin?.nama_keluarga).toBe('Keluarga Pak Jawin');
      expect(jawin?.rt).toBe('RT 03');
    });

    it('PointsRepo mengembalikan total tepat 120 poin untuk Keluarga Pak Jawin pada seed', async () => {
      const ledger = await repos.points.list({ householdId: 'hh-rt03-01' });
      expect(calculateHouseholdPoints(ledger, 'hh-rt03-01')).toBe(120);
    });

    it('ActionRepo.submit bersifat idempoten jika id yang sama dikirim dua kali', async () => {
      const actionId = crypto.randomUUID();
      const before = await repos.actions.list({ householdId: 'hh-rt03-01' });

      const first = await repos.actions.submit({
        id: actionId,
        household_id: 'hh-rt03-01',
        tanggal: REF_DATE,
        jenis_aksi: 'wadah_makan',
        catatan: 'Bawa rantang',
      });
      const second = await repos.actions.submit({
        id: actionId,
        household_id: 'hh-rt03-01',
        tanggal: REF_DATE,
        jenis_aksi: 'wadah_makan',
        catatan: 'Bawa rantang',
      });

      const after = await repos.actions.list({ householdId: 'hh-rt03-01' });
      expect(first.id).toBe(actionId);
      expect(second.id).toBe(actionId);
      expect(after).toHaveLength(before.length + 1);
    });

    it('ActionRepo.review menyetujui aksi & menambah poin tanpa duplikasi saat direview ulang', async () => {
      const actionId = crypto.randomUUID();
      await repos.actions.submit({
        id: actionId,
        household_id: 'hh-rt03-01',
        tanggal: REF_DATE,
        jenis_aksi: 'wadah_makan',
      });

      const reviewed = await repos.actions.review({
        action_id: actionId,
        verifier_id: 'usr-kader-03',
        decision: 'approved',
      });
      expect(reviewed.status).toBe('approved');

      // Review ulang tidak boleh menggandakan poin
      await repos.actions.review({
        action_id: actionId,
        verifier_id: 'usr-kader-03',
        decision: 'approved',
      });

      const ledger = await repos.points.list({ householdId: 'hh-rt03-01' });
      expect(calculateHouseholdPoints(ledger, 'hh-rt03-01')).toBe(135);
    });

    it('ActionRepo.review menyimpan alasan penolakan saat rejected tanpa menambah poin', async () => {
      const actionId = crypto.randomUUID();
      await repos.actions.submit({
        id: actionId,
        household_id: 'hh-rt03-01',
        tanggal: REF_DATE,
        jenis_aksi: 'tas_belanja',
      });

      const rejected = await repos.actions.review({
        action_id: actionId,
        verifier_id: 'usr-kader-03',
        decision: 'rejected',
        alasan_tolak: 'Foto buram',
      });
      expect(rejected.status).toBe('rejected');
      expect(rejected.alasan_tolak).toBe('Foto buram');

      const ledger = await repos.points.list({ householdId: 'hh-rt03-01' });
      expect(calculateHouseholdPoints(ledger, 'hh-rt03-01')).toBe(120);

      // T2: Aksi yang sudah rejected tidak boleh berubah menjadi approved saat direview ulang
      const reReviewed = await repos.actions.review({
        action_id: actionId,
        verifier_id: 'usr-kader-03',
        decision: 'approved',
      });
      expect(reReviewed.status).toBe('rejected');
      const ledgerAfter = await repos.points.list({ householdId: 'hh-rt03-01' });
      expect(calculateHouseholdPoints(ledgerAfter, 'hh-rt03-01')).toBe(120);
    });

    it('ChallengeRepo mengembalikan tantangan minggu aktif', async () => {
      const weekStart = getWeekStartMondayWib(REF_DATE);
      const current = await repos.challenges.getCurrent(weekStart);
      expect(current?.judul).toBe('Minggu tanpa plastik sekali pakai');
    });

    it('BadgeRepo.grant bersifat idempoten untuk id yang sama', async () => {
      const badgeId = crypto.randomUUID();
      const before = await repos.badges.list({ householdId: 'RT 03' });

      await repos.badges.grant({
        id: badgeId,
        household_id: 'RT 03',
        kode_lencana: 'zero_galon',
        tanggal: REF_DATE,
        diberikan_oleh: 'usr-kader-03',
      });
      await repos.badges.grant({
        id: badgeId,
        household_id: 'RT 03',
        kode_lencana: 'zero_galon',
        tanggal: REF_DATE,
        diberikan_oleh: 'usr-kader-03',
      });

      const after = await repos.badges.list({ householdId: 'RT 03' });
      expect(after).toHaveLength(before.length + 1);
    });

    it('ObservationRepo.submit bersifat idempoten untuk id yang sama & mendukung filter RT/jenis', async () => {
      const obsId = crypto.randomUUID();
      const before = await repos.observations.list({
        rt: 'RT 03',
        jenis: 'air_got',
      });

      await repos.observations.submit({
        id: obsId,
        rt: 'RT 03',
        jenis: 'air_got',
        lat: -7.7964,
        lng: 110.3704,
        jumlah_partikel: 16,
        dominasi: 'serat',
        lokasi_catatan: 'Selokan barat',
        tanggal: REF_DATE,
      });
      await repos.observations.submit({
        id: obsId,
        rt: 'RT 03',
        jenis: 'air_got',
        lat: -7.7964,
        lng: 110.3704,
        jumlah_partikel: 16,
        dominasi: 'serat',
        lokasi_catatan: 'Selokan barat',
        tanggal: REF_DATE,
      });

      const after = await repos.observations.list({
        rt: 'RT 03',
        jenis: 'air_got',
      });
      expect(after).toHaveLength(before.length + 1);
    });

    it('ConfigRepo membaca target_rt_persen = 70', async () => {
      expect(await repos.config.get('target_rt_persen')).toBe('70');
      const all = await repos.config.list();
      expect(all.some((c) => c.kunci === 'target_rt_persen')).toBe(true);
    });
  }
);

describe('Detail Implementasi Mock & Sheets', () => {
  it('MockRepo menyimpan seed_week, mendukung resetDemoData, dan otomatis memberi bonus seri 3 hari (T5)', async () => {
    const repos = createMockDataRepos({
      delayMs: 0,
      referenceDateWib: REF_DATE,
    });
    expect(await repos.config.get('seed_week')).toBe('2026-11-30');

    // hh-rt03-20 belum punya aksi -> buat 3 hari berturut-turut dan setujui
    const hhId = 'hh-rt03-20';
    for (const date of ['2026-12-02', '2026-12-03', '2026-12-04']) {
      const id = crypto.randomUUID();
      await repos.actions.submit({
        id,
        household_id: hhId,
        tanggal: date,
        jenis_aksi: 'tas_belanja',
      });
      await repos.actions.review({
        action_id: id,
        verifier_id: 'usr-kader-03',
        decision: 'approved',
      });
    }

    const ledger = await repos.points.list({ householdId: hhId });
    // 3 x 10 poin + 15 poin bonus seri 3 hari = 45 poin
    expect(calculateHouseholdPoints(ledger, hhId)).toBe(45);

    // Reset data contoh membersihkan aksi baru
    await repos.resetDemoData?.();
    const afterReset = await repos.points.list({ householdId: hhId });
    expect(calculateHouseholdPoints(afterReset, hhId)).toBe(0);
  });

  it('MockRepo menerapkan simulasi delay 150ms secara default', async () => {
    const repos = createMockDataRepos({ referenceDateWib: REF_DATE });
    const start = Date.now();
    await repos.config.get('target_rt_persen');
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(130);
  });

  it('SheetsClient mengirim POST dengan Content-Type text/plain;charset=utf-8', async () => {
    const fetchSpy = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ ok: true, data: [{ kunci: 'target_rt_persen', nilai: '70' }] }), {
        status: 200,
      })
    );

    const client = createSheetsClient({
      apiUrl: 'https://script.google.com/macros/s/demo/exec',
      getToken: () => 'tok-123',
      fetchImpl: fetchSpy,
    });

    await client.post('listConfig', {});
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://script.google.com/macros/s/demo/exec');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe(
      'text/plain;charset=utf-8'
    );
  });

  it('SyncQueue Dexie menerapkan retry exponential backoff & berhasil saat jatuh tempo', async () => {
    expect(computeExponentialBackoffMs(1, () => 0)).toBe(1000);
    expect(computeExponentialBackoffMs(2, () => 0)).toBe(2000);
    expect(computeExponentialBackoffMs(3, () => 0)).toBe(4000);
    expect(computeExponentialBackoffMs(20, () => 0)).toBe(300_000);

    const queueDb = new SheetsOfflineDB(`BackoffTest-${crypto.randomUUID()}`);
    const queue = new SyncQueue({ db: queueDb, randomFn: () => 0 });
    const jobId = crypto.randomUUID();

    await queue.enqueue({
      id: jobId,
      type: 'action',
      payload: { id: jobId },
    });

    // Gagal pertama pada t=10_000 -> jadwal retry t=11_000 (tetap pending)
    const firstTry = await queue.flush(
      {
        uploadPhoto: async () => 'https://drive.test/p.jpg',
        submitJob: async () => {
          throw new Error('Offline');
        },
      },
      10_000
    );
    expect(firstTry).toMatchObject({ synced: 0, deferred: 1, failed: 0 });

    // Sebelum jatuh tempo (t=10_500) -> dilewati
    const tooEarly = await queue.flush(
      {
        uploadPhoto: async () => 'https://drive.test/p.jpg',
        submitJob: async () => {},
      },
      10_500
    );
    expect(tooEarly).toMatchObject({ synced: 0, deferred: 0, failed: 0 });

    // Setelah jatuh tempo (t=11_000) -> sukses
    const retryOk = await queue.flush(
      {
        uploadPhoto: async () => 'https://drive.test/p.jpg',
        submitJob: async () => {},
      },
      11_000
    );
    expect(retryOk).toMatchObject({ synced: 1, deferred: 0, failed: 0 });
    expect(await queue.getCounts()).toEqual({
      pending: 0,
      sending: 0,
      synced: 1,
      failed: 0,
    });
  });
});
