import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import {
  NeuBadge,
  NeuButton,
  NeuCard,
  NeuProgress,
  NeuToggle,
} from '../../components/neu';
import { getDataRepos } from '../../data';
import { getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import { calculateRtWeeklyStats } from '../../domain/gamification';
import type { Badge } from '../../domain/types';
import { useAuthStore } from '../../stores/useAuthStore';

interface BadgeDefinition {
  code: string;
  title: string;
  subtitle: string;
  requirements: { id: string; label: string; description: string }[];
}

const ARISAN_BADGES: BadgeDefinition[] = [
  {
    code: 'zero_galon',
    title: 'Zero Galon',
    subtitle: 'Arisan RT tanpa air minum gelas/botol sekali pakai',
    requirements: [
      {
        id: 'no_cup',
        label: 'Tidak ada gelas plastik sekali pakai di meja arisan',
        description: 'Semua warga minum dari gelas kaca atau tumbler sendiri.',
      },
      {
        id: 'refill',
        label: 'Menyediakan air minum isi ulang (teko / galon guna ulang)',
        description: 'Tuan rumah arisan menyiapkan air minum dalam teko/dispenser.',
      },
      {
        id: 'snack',
        label: 'Konsumsi disajikan dengan piring/daun tanpa mika plastik',
        description: 'Hindari kemasan styrofoam atau plastik pembungkus sekali pakai.',
      },
      {
        id: 'doc',
        label: 'Dokumentasi bersama warga saat arisan hari Minggu',
        description: 'Kader mencatat dan memverifikasi kehadiran warga.',
      },
    ],
  },
  {
    code: 'minggu_tanpa_plastik',
    title: 'Minggu Tanpa Plastik',
    subtitle: 'Partisipasi aktif warga RT memenuhi target mingguan',
    requirements: [
      {
        id: 'target_rt',
        label: 'Minimal 70% KK di RT aktif mengirim bukti minggu ini',
        description: 'Cek ketercapaian di halaman Daftar KK.',
      },
      {
        id: 'verified',
        label: 'Seluruh bukti foto mingguan sudah diverifikasi Kader',
        description: 'Antrean verifikasi bersih sebelum arisan ditutup.',
      },
      {
        id: 'review_arisan',
        label: 'Hasil capaian RT dibacakan pada forum arisan Minggu',
        description: 'Memberi apresiasi kepada keluarga paling konsisten.',
      },
    ],
  },
  {
    code: 'acara_bebas_plastik',
    title: 'Acara Bebas Plastik',
    subtitle: 'Diraih saat kegiatan arisan RT bebas plastik sekali pakai',
    requirements: [
      {
        id: 'acara_wadah',
        label: 'Seluruh konsumsi arisan menggunakan wadah guna ulang',
        description: 'Tanpa kantong kresek atau kotak plastik sekali pakai.',
      },
      {
        id: 'acara_pilah',
        label: 'Tersedia tempat sampah terpilah di lokasi acara',
        description: 'Memisahkan sampah organik dan anorganik.',
      },
    ],
  },
];

export function KaderArisanPage() {
  const { rt, userId } = useAuthStore();
  const [selectedCode, setSelectedCode] = useState<string>('zero_galon');
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [earnedBadges, setEarnedBadges] = useState<Badge[]>([]);
  const [rtTargetReached, setRtTargetReached] = useState(false);
  const [rtParticipationPct, setRtParticipationPct] = useState(0);
  const [granting, setGranting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayWib = toWibDateString();
  const weekStart = getWeekStartMondayWib(todayWib);

  const loadBadges = async () => {
    const repos = getDataRepos();
    // Isolasi hak akses: hanya lencana & statistik RT milik Kader
    const [list, households, actions, ledger, targetStr] = await Promise.all([
      repos.badges.list({ householdId: rt }),
      repos.households.list({ rt }),
      repos.actions.list({ rt }),
      repos.points.list({ rt }),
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
    const myStat = stats.find((s) => s.rt === rt);
    setRtTargetReached(Boolean(myStat?.targetReached));
    setRtParticipationPct(myStat?.participationPercent ?? 0);
    setEarnedBadges(list);
  };

  useEffect(() => {
    void loadBadges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rt]);

  const currentDef =
    ARISAN_BADGES.find((b) => b.code === selectedCode) ?? ARISAN_BADGES[0];

  const isBadgeEarned = (code: string) => {
    if (code === 'minggu_tanpa_plastik') {
      // S7: Lencana mingguan dicek pada siklus minggu berjalan
      return earnedBadges.some(
        (b) => b.kode_lencana === code && b.tanggal >= weekStart
      );
    }
    return earnedBadges.some((b) => b.kode_lencana === code);
  };

  const earnedCodes = new Set(
    ARISAN_BADGES.filter((b) => isBadgeEarned(b.code)).map((b) => b.code)
  );
  const alreadyEarned = isBadgeEarned(currentDef.code);

  const isReqChecked = (reqId: string) => {
    // S7: Syarat 70% KK aktif dihitung otomatis dari data nyata RT
    if (currentDef.code === 'minggu_tanpa_plastik' && reqId === 'target_rt') {
      return rtTargetReached;
    }
    return Boolean(checks[`${currentDef.code}:${reqId}`]);
  };

  const checkedCount = currentDef.requirements.filter((req) =>
    isReqChecked(req.id)
  ).length;
  const totalReqs = currentDef.requirements.length;
  const allMet = checkedCount === totalReqs && totalReqs > 0;

  const handleToggle = (reqId: string, value: boolean) => {
    if (currentDef.code === 'minggu_tanpa_plastik' && reqId === 'target_rt') {
      return;
    }
    setFeedback(null);
    setChecks((prev) => ({
      ...prev,
      [`${currentDef.code}:${reqId}`]: value,
    }));
  };

  const handleGrantBadge = async () => {
    if (!allMet || alreadyEarned) return;
    setGranting(true);
    setFeedback(null);
    try {
      const repos = getDataRepos();
      await repos.badges.grant({
        id: crypto.randomUUID(),
        household_id: rt,
        kode_lencana: currentDef.code,
        tanggal: toWibDateString(),
        diberikan_oleh: userId,
      });
      setFeedback(
        `Lencana "${currentDef.title}" berhasil diberikan untuk ${rt}!`
      );
      await loadBadges();
    } finally {
      setGranting(false);
    }
  };

  return (
    <div className="space-y-5">
      <NeuCard variant="raised" padding="md" className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
          Arisan Minggu · {rt}
        </p>
        <h1 className="text-2xl font-extrabold text-[#1F2D27]">
          Mode Checklist Arisan & Pemberian Lencana
        </h1>
        <p className="text-sm text-[#4F6158]">
          Pandu pemeriksaan syarat bersama warga saat arisan Minggu. Tombol{' '}
          <strong className="text-[#1F2D27]">Beri lencana</strong> hanya aktif
          jika seluruh syarat terpenuhi.
        </p>
      </NeuCard>

      {feedback && (
        <NeuCard
          variant="raised-sm"
          padding="sm"
          role="status"
          aria-live="polite"
          className="zm-pop border-2 border-[#0F6B53] bg-[#0F6B53]/10 flex items-center gap-2.5 px-4 py-3"
        >
          <Sparkles className="w-5 h-5 text-[#0F6B53] shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1F2D27]">{feedback}</p>
        </NeuCard>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Kolom Kiri: Pilih lencana & Checklist */}
        <div className="lg:col-span-2 space-y-5">
          <NeuCard variant="raised" padding="md" className="space-y-3">
            <h2 className="text-base font-extrabold text-[#1F2D27]">
              1. Pilih lencana yang dinilai
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {ARISAN_BADGES.map((b) => {
                const isSelected = b.code === currentDef.code;
                const isDone = earnedCodes.has(b.code);
                return (
                  <button
                    key={b.code}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedCode(b.code);
                      setFeedback(null);
                    }}
                    className={[
                      'min-h-[48px] px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 transition-all duration-150',
                      isSelected
                        ? 'neu-inset-sm bg-[#D7E1DB] text-[#0F6B53] border-2 border-[#0F6B53]'
                        : 'neu-raised-sm text-[#1F2D27] border-2 border-transparent hover:bg-[#D7E1DB]/40',
                    ].join(' ')}
                  >
                    <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{b.title}</span>
                    {isDone && (
                      <CheckCircle2
                        className="w-4 h-4 text-[#0F6B53]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </NeuCard>

          <NeuCard variant="raised" padding="md" className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-[#1F2D27]">
                2. Checklist syarat: {currentDef.title}
              </h2>
              <p className="text-xs text-[#4F6158]">{currentDef.subtitle}</p>
            </div>

            <NeuCard variant="inset" padding="sm">
              <NeuProgress
                value={checkedCount}
                max={totalReqs}
                label={`${checkedCount} dari ${totalReqs} syarat terpenuhi`}
              />
            </NeuCard>

            <div className="divide-y divide-[#B5C2BA]/50">
              {currentDef.requirements.map((req) => {
                const isAutoTarget =
                  currentDef.code === 'minggu_tanpa_plastik' &&
                  req.id === 'target_rt';
                return (
                  <div key={req.id} className="py-2.5">
                    <NeuToggle
                      checked={isReqChecked(req.id)}
                      disabled={alreadyEarned || isAutoTarget}
                      onChange={(val) => handleToggle(req.id, val)}
                      label={req.label}
                      description={
                        isAutoTarget
                          ? `Dihitung otomatis dari data RT: saat ini ${rtParticipationPct}% KK aktif.`
                          : req.description
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <NeuButton
                variant="primary"
                fullWidth
                disabled={!allMet || alreadyEarned || granting}
                onClick={() => void handleGrantBadge()}
              >
                <Award className="w-5 h-5" aria-hidden="true" />
                <span>
                  {alreadyEarned
                    ? `Lencana ${currentDef.title} sudah diraih ${rt}`
                    : granting
                      ? 'Menyimpan lencana...'
                      : 'Beri lencana'}
                </span>
              </NeuButton>
              {!allMet && !alreadyEarned && (
                <p className="text-xs text-[#4F6158] mt-2 text-center">
                  Aktifkan semua {totalReqs} syarat di atas untuk menyalakan
                  tombol Beri lencana.
                </p>
              )}
            </div>
          </NeuCard>
        </div>

        {/* Kolom Kanan: Katalog Lencana RT */}
        <NeuCard variant="raised" padding="md" className="space-y-3 h-fit">
          <h2 className="text-base font-extrabold text-[#1F2D27]">
            Lencana {rt}
          </h2>
          <div className="space-y-3">
            {ARISAN_BADGES.map((b) => {
              const record = earnedBadges.find((e) => e.kode_lencana === b.code);
              return (
                <NeuBadge
                  key={b.code}
                  title={b.title}
                  subtitle={
                    record
                      ? `Diraih pada ${record.tanggal}`
                      : b.subtitle
                  }
                  earned={Boolean(record)}
                />
              );
            })}
          </div>
        </NeuCard>
      </div>
    </div>
  );
}
