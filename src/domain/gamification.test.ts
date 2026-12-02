import { describe, expect, it } from 'vitest';
import {
  ACTION_POINTS,
  RT_TARGET_BONUS_POINTS,
  calculateCumulativeStreakBonus,
  calculateHouseholdPoints,
  calculateRtTargetBonus,
  calculateRtWeeklyStats,
  calculateStreakDays,
  getExactStreakMilestoneBonus,
  getWeeklyChallengeDays,
} from './gamification';
import { getWeekStartMondayWib } from './date';
import { buildSeedData } from '../repositories/seed';

describe('gamification pure functions & seed consistency', () => {
  const refDate = '2026-12-04'; // Jumat
  const seed = buildSeedData(refDate);

  it('menghitung poin Keluarga Pak Jawin tepat 120 poin dari points_ledger', () => {
    const points = calculateHouseholdPoints(seed.points_ledger, 'hh-rt03-01');
    expect(points).toBe(120);
  });

  it('menghitung seri aksi Keluarga Pak Jawin tepat 5 hari berturut-turut', () => {
    const streak = calculateStreakDays(seed.actions, 'hh-rt03-01', refDate);
    expect(streak).toBe(5);
  });

  it('menghitung tantangan mingguan Sen–Jum selesai pada seed', () => {
    const weekStart = getWeekStartMondayWib(refDate);
    const days = getWeeklyChallengeDays(
      seed.actions,
      'hh-rt03-01',
      weekStart,
      refDate
    );
    expect(days).toHaveLength(7);
    expect(days.slice(0, 5).every((d) => d.completed)).toBe(true);
    expect(days.slice(5).every((d) => !d.completed)).toBe(true);
  });

  it('menghitung partisipasi & peringkat 5 RT (RT 03 = 18 dari 25 KK = 72%)', () => {
    const weekStart = getWeekStartMondayWib(refDate);
    const stats = calculateRtWeeklyStats(
      seed.households,
      seed.actions,
      seed.points_ledger,
      weekStart,
      70
    );

    expect(stats.map((s) => s.rt)).toEqual([
      'RT 02',
      'RT 03',
      'RT 05',
      'RT 01',
      'RT 04',
    ]);

    const rt03 = stats.find((s) => s.rt === 'RT 03');
    expect(rt03).toMatchObject({
      rt: 'RT 03',
      totalKk: 25,
      activeKk: 18,
      participationPercent: 72,
      targetReached: true,
    });
  });

  it('streak tetap bertahan jika hari ini belum setor tetapi kemarin sudah setor, dan reset jika bolong 1 hari penuh', () => {
    const streakYesterday = calculateStreakDays(
      seed.actions,
      'hh-rt03-01',
      '2026-12-05' // Sabtu, aksi terakhir Jumat
    );
    expect(streakYesterday).toBe(5);

    const streakBroken = calculateStreakDays(
      seed.actions,
      'hh-rt03-01',
      '2026-12-06' // Minggu, Sabtu bolong
    );
    expect(streakBroken).toBe(0);
  });

  it('menghitung poin per aksi, bonus streak 3/7/14 hari, dan bonus RT target 70%', () => {
    expect(ACTION_POINTS).toEqual({
      tas_belanja: 10,
      tumbler: 10,
      wadah_makan: 15,
      lainnya: 5,
    });

    expect(calculateCumulativeStreakBonus(2)).toBe(0);
    expect(calculateCumulativeStreakBonus(3)).toBe(15);
    expect(calculateCumulativeStreakBonus(7)).toBe(50); // 15 + 35
    expect(calculateCumulativeStreakBonus(14)).toBe(125); // 15 + 35 + 75

    expect(getExactStreakMilestoneBonus(3)?.bonus).toBe(15);
    expect(getExactStreakMilestoneBonus(7)?.bonus).toBe(35);
    expect(getExactStreakMilestoneBonus(14)?.bonus).toBe(75);
    expect(getExactStreakMilestoneBonus(5)).toBeNull();

    expect(calculateRtTargetBonus(69, 70)).toBe(0);
    expect(calculateRtTargetBonus(70, 70)).toBe(RT_TARGET_BONUS_POINTS);
    expect(calculateRtTargetBonus(84, 70)).toBe(RT_TARGET_BONUS_POINTS);
  });
});
