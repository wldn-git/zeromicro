import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FileDown,
  Lock,
  PackageCheck,
  Search,
  ShoppingBag,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { NeuButton, NeuCard, NeuProgress } from '../../components/neu';
import {
  buildWeeklyRtTrend,
  calculateCoordinatorKpis,
  generateAdvocacyRecommendations,
  type CoordinatorKpis,
  type DailyRtTrendPoint,
} from '../../domain/advocacy';
import { getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import { calculateRtWeeklyStats } from '../../domain/gamification';
import type { Observation, RtWeeklyStat } from '../../domain/types';
import { getDataRepos } from '../../data';
import { downloadMusyawarahPdf } from '../../services/pdfReport';
import { useAuthStore } from '../../stores/useAuthStore';

const RT_COLORS = ['#0F6B53', '#5B8552', '#1D4ED8', '#B45309', '#6D28D9'];

export function KoordinatorDasborPage() {
  const { role, rw } = useAuthStore();
  const [kpis, setKpis] = useState<CoordinatorKpis | null>(null);
  const [rtStats, setRtStats] = useState<RtWeeklyStat[]>([]);
  const [trendSeries, setTrendSeries] = useState<DailyRtTrendPoint[]>([]);
  const [trendRts, setTrendRts] = useState<string[]>([]);
  const [observations, setObservations] = useState<Observation[]>([]);
  const [recommendations, setRecommendations] = useState<[string, string, string]>([
    '',
    '',
    '',
  ]);
  const [targetPercent, setTargetPercent] = useState(70);
  const [loading, setLoading] = useState(true);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);
  const [sheetsNotice, setSheetsNotice] = useState<string | null>(null);

  const sheetsUrl = import.meta.env.VITE_SHEETS_URL ?? '';

  useEffect(() => {
    let active = true;
    async function load() {
      const repos = getDataRepos();
      const todayWib = toWibDateString();
      const weekStart = getWeekStartMondayWib(todayWib);

      const [households, actions, ledger, obsList, targetStr] =
        await Promise.all([
          repos.households.list(),
          repos.actions.list(),
          repos.points.list(),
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
      const computedKpis = calculateCoordinatorKpis(
        households,
        actions,
        obsList,
        stats
      );
      const trend = buildWeeklyRtTrend(households, actions, weekStart);
      const recs = generateAdvocacyRecommendations(
        stats,
        obsList,
        actions,
        target
      );

      if (active) {
        setKpis(computedKpis);
        setRtStats(stats);
        setTrendSeries(trend.series);
        setTrendRts(trend.rtNames);
        setObservations(obsList);
        setRecommendations(recs);
        setTargetPercent(target);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleDownloadPdf = async () => {
    if (!kpis) return;
    const todayWib = toWibDateString();
    const filename = await downloadMusyawarahPdf({
      rw,
      generatedDateWib: todayWib,
      targetPercent,
      kpis,
      rtStats,
      observations,
      recommendations,
    });
    setPdfNotice(`PDF "${filename}" berhasil dibuat dan diunduh.`);
  };

  if (loading || !kpis) {
    return (
      <div className="space-y-4">
        <NeuCard variant="raised" className="h-36 animate-pulse">
          <span className="sr-only">Memuat dasbor koordinator...</span>
        </NeuCard>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Header & Aksi Koordinator (Read-Only) */}
      <NeuCard
        variant="raised"
        padding="md"
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D7E1DB] text-[#0F6B53] text-xs font-bold">
            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mode Baca Saja (Read-Only) · {rw}</span>
          </div>
          <h1 className="text-2xl font-extrabold text-[#1F2D27]">
            Dasbor Koordinator & Musyawarah Desa
          </h1>
          <p className="text-sm text-[#4F6158]">
            Ringkasan capaian lintas RT untuk mahasiswa pendamping, Dinas LH,
            dan perangkat desa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <NeuButton variant="primary" onClick={() => void handleDownloadPdf()}>
            <FileDown className="w-5 h-5" aria-hidden="true" />
            <span>Buat Ringkasan Musyawarah Desa</span>
          </NeuButton>

          {role === 'koordinator' &&
            (sheetsUrl ? (
              <a
                href={sheetsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-4 py-3 rounded-2xl font-bold text-sm bg-[#E3EAE5] text-[#0F6B53] neu-raised-sm inline-flex items-center gap-2 hover:bg-[#D7E1DB]"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Buka data mentah di Google Sheets</span>
              </a>
            ) : (
              <NeuButton
                variant="secondary"
                onClick={() =>
                  setSheetsNotice(
                    'Tautan Google Sheets belum diisi. Tambahkan VITE_SHEETS_URL di file .env setelah spreadsheet ZeroMikro_DB dibuat.'
                  )
                }
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Buka data mentah di Google Sheets</span>
              </NeuButton>
            ))}
        </div>
      </NeuCard>

      {pdfNotice && (
        <NeuCard
          variant="raised-sm"
          padding="sm"
          role="status"
          aria-live="polite"
          className="zm-pop border-2 border-[#0F6B53] bg-[#0F6B53]/10 flex items-center gap-2.5 px-4 py-3"
        >
          <CheckCircle2
            className="w-5 h-5 text-[#0F6B53] shrink-0"
            aria-hidden="true"
          />
          <p className="text-sm font-bold text-[#1F2D27]">{pdfNotice}</p>
        </NeuCard>
      )}

      {sheetsNotice && (
        <NeuCard
          variant="raised-sm"
          padding="sm"
          role="status"
          className="border border-[#0F6B53]/40 bg-[#D7E1DB] px-4 py-3 text-xs sm:text-sm font-semibold text-[#1F2D27]"
        >
          {sheetsNotice}
        </NeuCard>
      )}

      {/* 4 Kartu KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <NeuCard variant="raised-sm" padding="md" className="space-y-1">
          <p className="text-xs font-bold text-[#4F6158] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#0F6B53]" aria-hidden="true" />
            KK Aktif Minggu Ini
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#1F2D27] tabular-nums">
            {kpis.activeKkTotal}
            <span className="text-sm font-bold text-[#4F6158]">
              {' '}
              / {kpis.totalKk} KK
            </span>
          </p>
        </NeuCard>

        <NeuCard variant="raised-sm" padding="md" className="space-y-1">
          <p className="text-xs font-bold text-[#4F6158] flex items-center gap-1.5">
            <PackageCheck
              className="w-4 h-4 text-[#0F6B53]"
              aria-hidden="true"
            />
            Aksi Terverifikasi
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#1F2D27] tabular-nums">
            {kpis.totalApprovedActions}
          </p>
        </NeuCard>

        <NeuCard variant="raised-sm" padding="md" className="space-y-1">
          <p className="text-xs font-bold text-[#4F6158] flex items-center gap-1.5">
            <ShoppingBag
              className="w-4 h-4 text-[#0F6B53]"
              aria-hidden="true"
            />
            Perkiraan Plastik Tertahan
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#0F6B53] tabular-nums">
            {kpis.estimatedPlasticBagsSaved}{' '}
            <span className="text-sm font-bold text-[#1F2D27]">buah</span>
          </p>
        </NeuCard>

        <NeuCard variant="raised-sm" padding="md" className="space-y-1">
          <p className="text-xs font-bold text-[#4F6158] flex items-center gap-1.5">
            <Search className="w-4 h-4 text-[#0F6B53]" aria-hidden="true" />
            Jumlah Pengamatan
          </p>
          <p className="text-2xl sm:text-3xl font-extrabold text-[#1F2D27] tabular-nums">
            {kpis.totalObservations}{' '}
            <span className="text-sm font-bold text-[#4F6158]">titik</span>
          </p>
        </NeuCard>
      </div>

      {/* Grafik Tren Mingguan Per RT (Recharts) & Ketercapaian Target */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <NeuCard
          variant="raised"
          padding="md"
          className="lg:col-span-3 space-y-3"
        >
          <h2 className="text-base font-extrabold text-[#1F2D27]">
            Tren Aksi Mingguan per RT (Sen–Min)
          </h2>
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#B5C2BA" />
                <XAxis dataKey="hari" stroke="#1F2D27" fontSize={12} />
                <YAxis stroke="#1F2D27" fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Legend />
                {trendRts.map((rtName, idx) => (
                  <Bar
                    key={rtName}
                    dataKey={rtName}
                    fill={RT_COLORS[idx % RT_COLORS.length]}
                    radius={[6, 6, 0, 0]}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </NeuCard>

        <NeuCard
          variant="raised"
          padding="md"
          className="lg:col-span-2 space-y-3"
        >
          <h2 className="text-base font-extrabold text-[#1F2D27]">
            Ketercapaian Target ({targetPercent}% KK Aktif)
          </h2>
          <div className="space-y-3">
            {rtStats.map((s) => (
              <div key={s.rt} className="rounded-2xl neu-inset-sm p-3">
                <NeuProgress
                  value={s.activeKk}
                  max={s.totalKk || 1}
                  targetPercent={targetPercent}
                  label={`${s.rt} · ${s.activeKk}/${s.totalKk} KK`}
                  sublabel={
                    s.targetReached
                      ? `Target tercapai (${s.totalPoints} poin)`
                      : `Perlu pendampingan (${s.totalPoints} poin)`
                  }
                />
              </div>
            ))}
          </div>
        </NeuCard>
      </div>

      {/* 3 Rekomendasi Advokasi Berbasis Data */}
      <NeuCard variant="raised" padding="md" className="space-y-3">
        <h2 className="text-base font-extrabold text-[#1F2D27]">
          3 Rekomendasi Advokasi untuk Musyawarah Desa
        </h2>
        <ol className="space-y-2.5 list-decimal pl-5 text-sm text-[#1F2D27]">
          {recommendations.map((rec, i) => (
            <li key={i} className="leading-relaxed">
              {rec}
            </li>
          ))}
        </ol>
      </NeuCard>
    </div>
  );
}
