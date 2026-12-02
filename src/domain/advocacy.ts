import { DAY_LABELS_ID, getWeekDaysWib } from './date';
import type {
  Action,
  ActionType,
  Household,
  Observation,
  RtWeeklyStat,
} from './types';

export interface CoordinatorKpis {
  activeKkTotal: number;
  totalKk: number;
  totalApprovedActions: number;
  estimatedPlasticBagsSaved: number;
  totalObservations: number;
}

const PLASTIC_SAVED_PER_ACTION: Record<ActionType, number> = {
  tas_belanja: 2, // rata-rata 2 kantong kresek per belanja
  tumbler: 1,     // 1 gelas/botol sekali pakai
  wadah_makan: 1, // 1 wadah styrofoam/plastik
  lainnya: 1,
};

/**
 * Menghitung KPI gabungan lintas RT untuk Dasbor Koordinator (read-only).
 */
export function calculateCoordinatorKpis(
  households: Household[],
  actions: Action[],
  observations: Observation[],
  rtStats: RtWeeklyStat[]
): CoordinatorKpis {
  const activeKkTotal = rtStats.reduce((sum, s) => sum + s.activeKk, 0);
  const totalKk = households.length;
  const approvedActions = actions.filter((a) => a.status === 'approved');
  const estimatedPlasticBagsSaved = approvedActions.reduce(
    (sum, a) => sum + (PLASTIC_SAVED_PER_ACTION[a.jenis_aksi] ?? 1),
    0
  );

  return {
    activeKkTotal,
    totalKk,
    totalApprovedActions: approvedActions.length,
    estimatedPlasticBagsSaved,
    totalObservations: observations.length,
  };
}

export interface DailyRtTrendPoint {
  hari: string;
  [rt: string]: string | number;
}

/**
 * Menyusun data tren aksi harian (Sen–Min) per RT untuk grafik Recharts.
 */
export function buildWeeklyRtTrend(
  households: Household[],
  actions: Action[],
  weekStartMonday: string
): { rtNames: string[]; series: DailyRtTrendPoint[] } {
  const hhToRt = new Map(households.map((h) => [h.id, h.rt]));
  const rtNames = Array.from(new Set(households.map((h) => h.rt))).sort();
  const days = getWeekDaysWib(weekStartMonday);

  const series: DailyRtTrendPoint[] = days.map((dateStr, idx) => {
    const point: DailyRtTrendPoint = { hari: DAY_LABELS_ID[idx] };
    for (const rt of rtNames) {
      point[rt] = 0;
    }
    for (const a of actions) {
      if (a.status !== 'approved' || a.tanggal !== dateStr) continue;
      const rt = hhToRt.get(a.household_id);
      if (rt && typeof point[rt] === 'number') {
        point[rt] = (point[rt] as number) + 1;
      }
    }
    return point;
  });

  return { rtNames, series };
}

/**
 * Menghasilkan tepat 3 rekomendasi advokasi berbasis data untuk Musyawarah Desa.
 */
export function generateAdvocacyRecommendations(
  rtStats: RtWeeklyStat[],
  observations: Observation[],
  actions: Action[],
  targetPercent = 70
): [string, string, string] {
  // 1. Rekomendasi berbasis partisipasi RT terendah
  const belowTarget = rtStats
    .filter((s) => s.participationPercent < targetPercent)
    .sort((a, b) => a.participationPercent - b.participationPercent);

  const rec1 =
    belowTarget.length > 0
      ? `Prioritaskan pendampingan di ${belowTarget
          .map((s) => `${s.rt} (${s.participationPercent}%)`)
          .join(', ')} melalui arisan warga agar mencapai target ${targetPercent}% KK aktif.`
      : `Seluruh RT telah melampaui target ${targetPercent}% KK aktif; pertahankan dengan program percontohan tingkat RW/Desa.`;

  // 2. Rekomendasi berbasis temuan mikroplastik (dominasi & titik tertinggi)
  const dominanceCount = new Map<string, number>();
  let highestObs: Observation | null = null;
  for (const obs of observations) {
    dominanceCount.set(
      obs.dominasi,
      (dominanceCount.get(obs.dominasi) ?? 0) + 1
    );
    if (!highestObs || obs.jumlah_partikel > highestObs.jumlah_partikel) {
      highestObs = obs;
    }
  }
  const topDominance = Array.from(dominanceCount.entries()).sort(
    (a, b) => b[1] - a[1]
  )[0]?.[0];

  const rec2 = highestObs
    ? `Temuan mikroplastik tertinggi tercatat di ${highestObs.rt} (${highestObs.jumlah_partikel} partikel, dominan ${
        topDominance ?? highestObs.dominasi
      }); dorong pemasangan saringan saluran rumah tangga dan kerja bakti drainase.`
    : 'Lanjutkan pengambilan sampel air got bulanan di seluruh RT untuk memetakan titik rawan mikroplastik.';

  // 3. Rekomendasi berbasis aksi warga terbanyak untuk kebijakan desa
  const approved = actions.filter((a) => a.status === 'approved');
  const tasCount = approved.filter((a) => a.jenis_aksi === 'tas_belanja').length;
  const wadahCount = approved.filter((a) => a.jenis_aksi === 'wadah_makan').length;
  const tumblerCount = approved.filter((a) => a.jenis_aksi === 'tumbler').length;

  const rec3 =
    tasCount >= wadahCount && tasCount >= tumblerCount
      ? `Aksi terbanyak adalah membawa tas belanja sendiri (${tasCount} aksi terverifikasi); usulkan imbauan warung dan pasar desa mengurangi kantong kresek sekali pakai.`
      : `Aksi terbanyak warga berfokus pada wadah makan/tumbler guna ulang; terapkan standar acara desa bebas botol dan mika plastik sekali pakai.`;

  return [rec1, rec2, rec3];
}
