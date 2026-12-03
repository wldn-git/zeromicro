import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  ChevronRight,
  Clock,
  Flame,
  Search,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  NeuButton,
  NeuCard,
  NeuDayDot,
  NeuProgress,
} from '../../components/neu';
import { getDataRepos, getDataSource } from '../../data';
import { getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import {
  ACTION_LABELS,
  calculateHouseholdPoints,
  calculateRtWeeklyStats,
  calculateStreakDays,
  getWeeklyChallengeDays,
  type WeeklyDayStatus,
} from '../../domain/gamification';
import type { Action, Challenge, RtWeeklyStat } from '../../domain/types';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSyncStore } from '../../stores/useSyncStore';

interface DashboardData {
  points: number;
  streak: number;
  pendingTodayCount: number;
  challengeTitle: string;
  weekDays: WeeklyDayStatus[];
  rtStat: RtWeeklyStat | null;
  targetPercent: number;
  recentActions: Action[];
  pendingSyncIds: Set<string>;
}

function getGreetingWib(): string {
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    hour12: false,
  }).format(new Date());
  const hour = Number(hourStr);
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

export function BerandaWargaPage() {
  const { householdId, householdName, rt, rw } = useAuthStore();
  const { pendingCount, lastSyncedAt } = useSyncStore();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const isMockMode = getDataSource() === 'mock';

  useEffect(() => {
    let active = true;
    async function load() {
      const repos = getDataRepos();
      const todayWib = toWibDateString();
      const weekStart = getWeekStartMondayWib(todayWib);

      const [
        households,
        allActions,
        allLedger,
        challenge,
        targetStr,
        pendingSyncIds,
      ] = await Promise.all([
        repos.households.list(),
        repos.actions.list(),
        repos.points.list(),
        repos.challenges.getCurrent(weekStart),
        repos.config.get('target_rt_persen'),
        repos.getPendingRecordIds
          ? repos.getPendingRecordIds()
          : Promise.resolve(new Set<string>()),
      ]);

      const targetPercent = Number(targetStr ?? 70) || 70;
      const points = calculateHouseholdPoints(allLedger, householdId);
      // S5: Streak resmi hanya menghitung aksi approved (konsisten dengan Kader)
      const streak = calculateStreakDays(allActions, householdId, todayWib, [
        'approved',
      ]);
      const pendingTodayCount = allActions.filter(
        (a) =>
          a.household_id === householdId &&
          a.status === 'pending' &&
          a.tanggal === todayWib
      ).length;
      const weekDays = getWeeklyChallengeDays(
        allActions,
        householdId,
        weekStart,
        todayWib,
        ['approved', 'pending']
      );
      const rtStats = calculateRtWeeklyStats(
        households,
        allActions,
        allLedger,
        weekStart,
        targetPercent
      );
      const rtStat = rtStats.find((s) => s.rt === rt) ?? null;
      const recentActions = allActions
        .filter((a) => a.household_id === householdId)
        .slice(0, 3);

      if (active) {
        setData({
          points,
          streak,
          pendingTodayCount,
          challengeTitle:
            (challenge as Challenge | undefined)?.judul ??
            'Minggu tanpa plastik sekali pakai',
          weekDays,
          rtStat,
          targetPercent,
          recentActions,
          pendingSyncIds,
        });
        setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [householdId, rt, pendingCount, lastSyncedAt]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <NeuCard variant="raised" className="animate-pulse h-28">
          <span className="sr-only">Memuat beranda warga...</span>
        </NeuCard>
        <div className="grid grid-cols-2 gap-3.5">
          <NeuCard variant="raised-sm" className="animate-pulse h-24">
            <span className="sr-only">Memuat poin...</span>
          </NeuCard>
          <NeuCard variant="raised-sm" className="animate-pulse h-24">
            <span className="sr-only">Memuat seri...</span>
          </NeuCard>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Kartu Timbul */}
      <NeuCard variant="raised" padding="md" className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
              {getGreetingWib()} · {rt} · {rw}
            </p>
            <h1 className="text-2xl font-extrabold text-[#1F2D27] mt-0.5">
              {householdName}
            </h1>
          </div>
          {isMockMode && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#D7E1DB] text-[#1F2D27] shrink-0">
              Data contoh
            </span>
          )}
        </div>

        {/* Kartu Poin Keluarga & Seri Aksi Berdampingan */}
        <div className="grid grid-cols-2 gap-3.5">
          <NeuCard
            variant="raised-sm"
            padding="sm"
            className="zm-pop flex flex-col justify-between min-h-[92px]"
          >
            <span className="text-xs font-bold text-[#4F6158] flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-[#0F6B53]" aria-hidden="true" />
              Poin keluarga
            </span>
            <p className="text-3xl font-extrabold text-[#1F2D27] tabular-nums">
              {data.points}
            </p>
          </NeuCard>

          <div className="zm-pop rounded-2xl p-3 bg-[#F2B33D] text-[#1F2D27] shadow-[4px_4px_8px_#B5C2BA,-4px_-4px_8px_#FFFFFF] flex flex-col justify-between min-h-[92px]">
            <span className="text-xs font-bold text-[#1F2D27] flex items-center gap-1">
              <Flame className="w-4 h-4" aria-hidden="true" />
              Seri aksi
            </span>
            <p className="text-3xl font-extrabold tabular-nums">
              {data.streak}{' '}
              <span className="text-base font-bold">hari</span>
            </p>
            {data.pendingTodayCount > 0 && (
              <span className="text-[11px] font-bold text-[#1F2D27]">
                +{data.pendingTodayCount} menunggu verifikasi
              </span>
            )}
          </div>
        </div>
      </NeuCard>

      {/* Kartu Tantangan Minggu Ini */}
      <NeuCard variant="raised" padding="md" className="space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#0F6B53]">
            Tantangan Minggu Ini
          </p>
          <h2 className="text-lg font-extrabold text-[#1F2D27] mt-0.5">
            {data.challengeTitle}
          </h2>
        </div>

        <div className="flex items-center justify-between gap-1 overflow-x-auto py-1">
          {data.weekDays.map((day) => (
            <NeuDayDot
              key={day.date}
              dayLabel={day.dayLabel}
              completed={day.completed}
              isToday={day.isToday}
            />
          ))}
        </div>

        <NeuButton
          variant="primary"
          fullWidth
          onClick={() => navigate('/bukti')}
        >
          <Camera className="w-5 h-5" aria-hidden="true" />
          <span>Kirim bukti hari ini</span>
        </NeuButton>
      </NeuCard>

      {/* Progress RT dengan Track Inset */}
      {data.rtStat && (
        <NeuCard variant="raised" padding="md" className="space-y-3">
          <NeuCard variant="inset" padding="md">
            <NeuProgress
              value={data.rtStat.activeKk}
              max={data.rtStat.totalKk}
              targetPercent={data.targetPercent}
              label={`${data.rtStat.activeKk} dari ${data.rtStat.totalKk} KK di ${data.rtStat.rt} sudah ikut minggu ini`}
              sublabel={`Target RT: ${data.targetPercent}% KK aktif tiap minggu`}
            />
          </NeuCard>
        </NeuCard>
      )}

      {/* Kartu Amati Mikroplastik */}
      <Link to="/amati" className="block group">
        <NeuCard
          variant="raised-sm"
          padding="md"
          className="flex items-center justify-between gap-3 group-hover:bg-[#D7E1DB]/50"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl neu-inset-sm flex items-center justify-center text-[#0F6B53] shrink-0">
              <Search className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#1F2D27]">
                Amati mikroplastik
              </h2>
              <p className="text-xs text-[#4F6158] mt-0.5">
                Ambil sampel air hujan atau air got
              </p>
            </div>
          </div>
          <ChevronRight
            className="w-5 h-5 text-[#0F6B53] shrink-0"
            aria-hidden="true"
          />
        </NeuCard>
      </Link>

      {/* Ringkasan Bukti Terbaru */}
      {data.recentActions.length > 0 && (
        <NeuCard variant="raised" padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#1F2D27]">
              Kiriman terbaru keluarga
            </h2>
            <Link
              to="/bukti"
              className="text-xs font-bold text-[#0F6B53] underline min-h-[48px] inline-flex items-center"
            >
              Lihat semua
            </Link>
          </div>

          <ul className="space-y-2.5">
            {data.recentActions.map((act) => {
              const isWaitingSync = data.pendingSyncIds.has(act.id);
              const label = ACTION_LABELS[act.jenis_aksi]?.title ?? act.jenis_aksi;
              return (
                <li
                  key={act.id}
                  className="rounded-2xl neu-raised-sm px-3.5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#1F2D27] truncate">
                      {label}
                    </p>
                    <p className="text-xs text-[#4F6158]">{act.tanggal}</p>
                    {act.status === 'rejected' && act.alasan_tolak && (
                      <p className="text-xs font-semibold text-[#B42318] mt-0.5">
                        Alasan: {act.alasan_tolak}
                      </p>
                    )}
                  </div>

                  {isWaitingSync ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#F2B33D] text-[#1F2D27] shrink-0">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Menunggu sinkron
                    </span>
                  ) : act.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0F6B53] text-white shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Disetujui
                    </span>
                  ) : act.status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#B42318] text-white shrink-0">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Ditolak
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#D7E1DB] text-[#1F2D27] shrink-0">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Menunggu verifikasi
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </NeuCard>
      )}
    </div>
  );
}
