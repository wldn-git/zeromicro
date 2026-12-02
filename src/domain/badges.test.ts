import { describe, expect, it } from 'vitest';
import { getWeekStartMondayWib } from './date';
import { evaluateBadgeCatalog } from './badges';
import { calculateRtWeeklyStats } from './gamification';
import { buildSeedData } from '../repositories/seed';

describe('badge catalog evaluator', () => {
  const refDate = '2026-12-04';
  const seed = buildSeedData(refDate);
  const weekStart = getWeekStartMondayWib(refDate);

  it('mengevaluasi lencana manual Kader dan lencana otomatis RT 03 dengan benar', () => {
    const rtStats = calculateRtWeeklyStats(
      seed.households,
      seed.actions,
      seed.points_ledger,
      weekStart,
      70
    );
    const rt03Stat = rtStats.find((s) => s.rt === 'RT 03') ?? null;

    const evaluated = evaluateBadgeCatalog({
      rt: 'RT 03',
      householdId: 'hh-rt03-01',
      grantedBadges: seed.badges,
      rtStat: rt03Stat,
      observations: seed.observations,
      householdActions: seed.actions.filter(
        (a) => a.household_id === 'hh-rt03-01'
      ),
    });

    const byCode = new Map(evaluated.map((b) => [b.code, b]));
    expect(byCode.get('acara_bebas_plastik')?.earned).toBe(true);
    expect(byCode.get('rt_tangguh_70')?.earned).toBe(true);
    expect(byCode.get('pengamat_air_got')?.earned).toBe(true);
    expect(byCode.get('zero_galon')?.earned).toBe(false);
    expect(byCode.get('pejuang_tumbler')?.earned).toBe(false);
  });
});
