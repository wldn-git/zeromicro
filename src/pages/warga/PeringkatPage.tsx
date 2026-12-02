import { useEffect, useState } from 'react';
import { Award, Flame, Sparkles, Trophy } from 'lucide-react';
import { NeuBadge, NeuCard, NeuProgress } from '../../components/neu';
import { evaluateBadgeCatalog, type EvaluatedBadge } from '../../domain/badges';
import { getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import {
  ACTION_LABELS,
  ACTION_POINTS,
  RT_TARGET_BONUS_POINTS,
  STREAK_BONUS_MILESTONES,
  calculateRtTargetBonus,
  calculateRtWeeklyStats,
} from '../../domain/gamification';
import type { ActionType, RtWeeklyStat } from '../../domain/types';
import { getRepositories } from '../../repositories';
import { useAuthStore } from '../../stores/useAuthStore';

export function PeringkatPage() {
  const { rt, rw, householdId } = useAuthStore();
  const [rtStats, setRtStats] = useState<RtWeeklyStat[]>([]);
  const [targetPercent, setTargetPercent] = useState(70);
  const [badges, setBadges] = useState<EvaluatedBadge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const repos = getRepositories();
      const todayWib = toWibDateString();
      const weekStart = getWeekStartMondayWib(todayWib);

      const [
        households,
        actions,
        ledger,
        grantedBadges,
        observations,
        targetStr,
      ] = await Promise.all([
        repos.households.listByRt(),
        repos.actions.list(),
        repos.pointsLedger.list(),
        repos.badges.list(),
        repos.observations.list(),
        repos.config.get('target_rt_persen'),
      ]);

      const target = Number(targetStr ?? 70) || 70;
      const stats = calculateRtWeeklyStats(
        households,
        actions,
        ledger,
        weekStart,
        target
      );
      const myRtStat = stats.find((s) => s.rt === rt) ?? null;
      const evaluated = evaluateBadgeCatalog({
        rt,
        householdId,
        grantedBadges,
        rtStat: myRtStat,
        observations,
        householdActions: actions.filter((a) => a.household_id === householdId),
      });

      if (active) {
        setRtStats(stats);
        setTargetPercent(target);
        setBadges(evaluated);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [rt, householdId]);

  const myRank = rtStats.findIndex((s) => s.rt === rt) + 1;
  const rtBadges = badges.filter((b) => b.scope === 'rt');
  const familyBadges = badges.filter((b) => b.scope === 'keluarga');

  if (loading) {
    return (
      <div className="space-y-4">
        <NeuCard variant="raised" className="h-44 animate-pulse">
          <span className="sr-only">Memuat peringkat RT...</span>
        </NeuCard>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Kartu Peringkat RT */}
      <NeuCard variant="raised" padding="md" className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
              Partisipasi Mingguan · {rw}
            </p>
            <h1 className="text-xl font-extrabold text-[#1F2D27] mt-0.5">
              Peringkat RT
            </h1>
          </div>
          {myRank > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0F6B53] text-white text-xs font-bold shrink-0">
              <Trophy className="w-4 h-4 text-[#F2B33D]" aria-hidden="true" />
              {rt} · peringkat {myRank} dari {rtStats.length}
            </span>
          )}
        </div>

        <div className="space-y-3">
          {rtStats.map((stat, idx) => {
            const isOwnRt = stat.rt === rt;
            const rtBonus = calculateRtTargetBonus(
              stat.participationPercent,
              targetPercent
            );
            return (
              <div
                key={stat.rt}
                className={[
                  'rounded-2xl p-3.5 transition-all',
                  isOwnRt
                    ? 'neu-inset-sm bg-[#D7E1DB] border-2 border-[#0F6B53]'
                    : 'neu-raised-sm border-2 border-transparent',
                ].join(' ')}
              >
                <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-[#1F2D27]">
                      {idx + 1}. {stat.rt}
                    </span>
                    {isOwnRt && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0F6B53] text-white">
                        RT kamu
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {rtBonus > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F2B33D] text-[#1F2D27]">
                        Target tercapai (+{rtBonus} poin RT)
                      </span>
                    )}
                    <span className="text-[#4F6158] tabular-nums">
                      {stat.activeKk}/{stat.totalKk} KK
                    </span>
                  </div>
                </div>

                <NeuProgress
                  value={stat.activeKk}
                  max={stat.totalKk || 1}
                  targetPercent={targetPercent}
                  showPercent
                />
              </div>
            );
          })}
        </div>
      </NeuCard>

      {/* Kartu Lencana RT */}
      <NeuCard variant="raised" padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#1F2D27] flex items-center gap-2">
            <Award className="w-5 h-5 text-[#0F6B53]" aria-hidden="true" />
            Lencana {rt}
          </h2>
          <span className="text-xs font-bold text-[#4F6158]">
            {rtBadges.filter((b) => b.earned).length}/{rtBadges.length} diraih
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {rtBadges.map((b) => (
            <NeuBadge
              key={b.code}
              title={b.title}
              subtitle={
                b.earnedDate
                  ? `${b.subtitle} · ${b.earnedDate}`
                  : b.subtitle
              }
              earned={b.earned}
            />
          ))}
        </div>
      </NeuCard>

      {/* Katalog Lencana Keluarga & Aturan Poin */}
      <NeuCard variant="raised" padding="md" className="space-y-4">
        <h2 className="text-base font-extrabold text-[#1F2D27] flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#0F6B53]" aria-hidden="true" />
          Lencana Keluarga & Cara Kumpul Poin
        </h2>

        <div className="space-y-2.5">
          {familyBadges.map((b) => (
            <NeuBadge
              key={b.code}
              title={b.title}
              subtitle={b.subtitle}
              earned={b.earned}
            />
          ))}
        </div>

        <div className="rounded-2xl neu-inset-sm p-4 space-y-3">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#0F6B53]">
            Aturan Poin Harian
          </h3>
          <ul className="space-y-1.5 text-xs text-[#1F2D27]">
            {(Object.keys(ACTION_POINTS) as ActionType[]).map((key) => (
              <li key={key} className="flex items-center justify-between gap-2">
                <span>{ACTION_LABELS[key].title}</span>
                <strong className="text-[#0F6B53] tabular-nums">
                  +{ACTION_POINTS[key]} poin
                </strong>
              </li>
            ))}
          </ul>

          <div className="border-t border-[#B5C2BA]/60 pt-2.5 space-y-1.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#0F6B53] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              Bonus Seri & Target RT
            </h3>
            <ul className="space-y-1 text-xs text-[#1F2D27]">
              {STREAK_BONUS_MILESTONES.map((m) => (
                <li
                  key={m.days}
                  className="flex items-center justify-between gap-2"
                >
                  <span>{m.label}</span>
                  <strong className="text-[#0F6B53] tabular-nums">
                    +{m.bonus} poin
                  </strong>
                </li>
              ))}
              <li className="flex items-center justify-between gap-2">
                <span>Bonus RT capai target {targetPercent}% KK aktif</span>
                <strong className="text-[#0F6B53] tabular-nums">
                  +{RT_TARGET_BONUS_POINTS} poin RT
                </strong>
              </li>
            </ul>
          </div>
        </div>
      </NeuCard>
    </div>
  );
}
