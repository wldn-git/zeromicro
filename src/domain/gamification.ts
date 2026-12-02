import { DAY_LABELS_ID, addDaysWib, getWeekDaysWib } from './date';
import type {
  Action,
  ActionStatus,
  ActionType,
  Household,
  PointsLedger,
  RtWeeklyStat,
} from './types';

export const ACTION_POINTS: Record<ActionType, number> = {
  tas_belanja: 10,
  tumbler: 10,
  wadah_makan: 15,
  lainnya: 5,
};

export const STREAK_BONUS_MILESTONES = [
  { days: 3, bonus: 15, label: 'Bonus seri 3 hari' },
  { days: 7, bonus: 35, label: 'Bonus seri 7 hari' },
  { days: 14, bonus: 75, label: 'Bonus seri 14 hari' },
] as const;

export const RT_TARGET_BONUS_POINTS = 50;

/**
 * Menghitung total bonus poin kumulatif yang berhak didapat untuk jumlah streak tertentu.
 */
export function calculateCumulativeStreakBonus(streakDays: number): number {
  return STREAK_BONUS_MILESTONES.reduce(
    (sum, m) => (streakDays >= m.days ? sum + m.bonus : sum),
    0
  );
}

/**
 * Mengembalikan bonus milestone tepat saat mencapai 3, 7, atau 14 hari.
 */
export function getExactStreakMilestoneBonus(
  streakDays: number
): { days: number; bonus: number; label: string } | null {
  return (
    STREAK_BONUS_MILESTONES.find((m) => m.days === streakDays) ?? null
  );
}

/**
 * Menghitung bonus kolektif RT ketika partisipasi mingguan mencapai target (>= 70%).
 */
export function calculateRtTargetBonus(
  participationPercent: number,
  targetPercent = 70
): number {
  return participationPercent >= targetPercent ? RT_TARGET_BONUS_POINTS : 0;
}

export const ACTION_LABELS: Record<
  ActionType,
  { title: string; subtitle: string }
> = {
  tas_belanja: {
    title: 'Bawa tas belanja sendiri',
    subtitle: 'Belanja tanpa kantong plastik',
  },
  tumbler: {
    title: 'Bawa tumbler atau botol minum',
    subtitle: 'Tanpa gelas atau botol sekali pakai',
  },
  wadah_makan: {
    title: 'Bawa wadah makan sendiri',
    subtitle: 'Tanpa styrofoam atau kemasan plastik',
  },
  lainnya: {
    title: 'Lainnya',
    subtitle: 'Kegiatan mengurangi pemakaian plastik sekali pakai',
  },
};

/**
 * Menghitung total poin keluarga dari tabel append-only points_ledger.
 */
export function calculateHouseholdPoints(
  ledger: PointsLedger[],
  householdId: string
): number {
  return ledger
    .filter((entry) => entry.household_id === householdId)
    .reduce((sum, entry) => sum + entry.poin, 0);
}

/**
 * Menghitung seri aksi harian berturut-turut (streak) hingga referenceDateWib.
 * Jika referenceDateWib belum memiliki aksi, tetap menghitung berurutan dari kemarin
 * agar streak berjalan tidak langsung terputus sebelum hari berakhir.
 */
export function calculateStreakDays(
  actions: Action[],
  householdId: string,
  referenceDateWib: string,
  allowedStatuses: ActionStatus[] = ['approved']
): number {
  const activeDates = new Set(
    actions
      .filter(
        (a) =>
          a.household_id === householdId &&
          allowedStatuses.includes(a.status)
      )
      .map((a) => a.tanggal)
  );

  if (activeDates.size === 0) return 0;

  let cursor = referenceDateWib;
  if (!activeDates.has(cursor)) {
    const yesterday = addDaysWib(referenceDateWib, -1);
    if (!activeDates.has(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDaysWib(cursor, -1);
  }
  return streak;
}

export interface WeeklyDayStatus {
  dayLabel: string;
  date: string;
  completed: boolean;
  isToday: boolean;
}

/**
 * Menghasilkan status 7 hari (Sen–Min) untuk tantangan mingguan keluarga.
 */
export function getWeeklyChallengeDays(
  actions: Action[],
  householdId: string,
  weekStartMonday: string,
  todayWib: string,
  allowedStatuses: ActionStatus[] = ['approved', 'pending']
): WeeklyDayStatus[] {
  const dates = new Set(
    actions
      .filter(
        (a) =>
          a.household_id === householdId &&
          allowedStatuses.includes(a.status)
      )
      .map((a) => a.tanggal)
  );

  return getWeekDaysWib(weekStartMonday).map((date, idx) => ({
    dayLabel: DAY_LABELS_ID[idx],
    date,
    completed: dates.has(date),
    isToday: date === todayWib,
  }));
}

/**
 * Menghitung statistik & peringkat mingguan per RT secara murni dari data keluarga, aksi, dan ledger.
 */
export function calculateRtWeeklyStats(
  households: Household[],
  actions: Action[],
  ledger: PointsLedger[],
  weekStartMonday: string,
  targetPercent = 70
): RtWeeklyStat[] {
  const weekDays = new Set(getWeekDaysWib(weekStartMonday));
  const householdById = new Map(households.map((h) => [h.id, h]));

  const rtGroups = new Map<string, Household[]>();
  for (const h of households) {
    const list = rtGroups.get(h.rt) ?? [];
    list.push(h);
    rtGroups.set(h.rt, list);
  }

  const activeKkByRt = new Map<string, Set<string>>();
  const approvedActionsByRt = new Map<string, number>();

  for (const a of actions) {
    if (a.status !== 'approved') continue;
    const h = householdById.get(a.household_id);
    if (!h) continue;

    approvedActionsByRt.set(h.rt, (approvedActionsByRt.get(h.rt) ?? 0) + 1);

    if (weekDays.has(a.tanggal)) {
      const set = activeKkByRt.get(h.rt) ?? new Set<string>();
      set.add(h.id);
      activeKkByRt.set(h.rt, set);
    }
  }

  const pointsByRt = new Map<string, number>();
  for (const entry of ledger) {
    const h = householdById.get(entry.household_id);
    if (!h) continue;
    pointsByRt.set(h.rt, (pointsByRt.get(h.rt) ?? 0) + entry.poin);
  }

  const stats: RtWeeklyStat[] = [];
  for (const [rt, members] of rtGroups.entries()) {
    const totalKk = members.length;
    const activeKk = activeKkByRt.get(rt)?.size ?? 0;
    const participationPercent =
      totalKk > 0 ? Math.round((activeKk / totalKk) * 100) : 0;

    stats.push({
      rt,
      totalKk,
      activeKk,
      participationPercent,
      targetReached: participationPercent >= targetPercent,
      totalApprovedActions: approvedActionsByRt.get(rt) ?? 0,
      totalPoints: pointsByRt.get(rt) ?? 0,
    });
  }

  return stats.sort(
    (a, b) =>
      b.participationPercent - a.participationPercent ||
      b.totalPoints - a.totalPoints ||
      a.rt.localeCompare(b.rt)
  );
}
