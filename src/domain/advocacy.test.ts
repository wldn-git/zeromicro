import { describe, expect, it } from 'vitest';
import {
  buildWeeklyRtTrend,
  calculateCoordinatorKpis,
  generateAdvocacyRecommendations,
} from './advocacy';
import { getWeekStartMondayWib } from './date';
import { calculateRtWeeklyStats } from './gamification';
import { buildSeedData } from '../repositories/seed';

describe('advocacy & coordinator analytics', () => {
  const refDate = '2026-12-04';
  const seed = buildSeedData(refDate);
  const weekStart = getWeekStartMondayWib(refDate);
  const rtStats = calculateRtWeeklyStats(
    seed.households,
    seed.actions,
    seed.points_ledger,
    weekStart,
    70
  );

  it('menghitung KPI Koordinator & perkiraan plastik tertahan dengan benar', () => {
    const kpis = calculateCoordinatorKpis(
      seed.households,
      seed.actions,
      seed.observations,
      rtStats
    );

    expect(kpis.totalKk).toBe(122); // 25+25+25+22+25
    expect(kpis.activeKkTotal).toBe(79); // 14+21+18+9+17
    expect(kpis.totalApprovedActions).toBeGreaterThan(70);
    expect(kpis.estimatedPlasticBagsSaved).toBeGreaterThan(
      kpis.totalApprovedActions
    );
    expect(kpis.totalObservations).toBe(7);
  });

  it('menyusun seri tren mingguan 7 hari (Sen–Min) per RT', () => {
    const { rtNames, series } = buildWeeklyRtTrend(
      seed.households,
      seed.actions,
      weekStart
    );
    expect(rtNames).toEqual(['RT 01', 'RT 02', 'RT 03', 'RT 04', 'RT 05']);
    expect(series).toHaveLength(7);
    expect(series[0].hari).toBe('Sen');
    expect(series[6].hari).toBe('Min');
  });

  it('menghasilkan tepat 3 rekomendasi advokasi berbasis data', () => {
    const recs = generateAdvocacyRecommendations(
      rtStats,
      seed.observations,
      seed.actions,
      70
    );
    expect(recs).toHaveLength(3);
    expect(recs[0]).toContain('RT 04');
    expect(recs[1]).toContain('RT 03');
    expect(recs[2].length).toBeGreaterThan(20);
  });
});
