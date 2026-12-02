import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  NeuButton,
  NeuCard,
  NeuInput,
  NeuTabBar,
} from '../../components/neu';
import { ACTION_LABELS, ACTION_POINTS } from '../../domain/gamification';
import type { Action, Household } from '../../domain/types';
import { getRepositories } from '../../repositories';
import { useAuthStore } from '../../stores/useAuthStore';

export function KaderVerifikasiPage() {
  const { rt, userId } = useAuthStore();
  const [tab, setTab] = useState<'pending' | 'riwayat'>('pending');
  const [actions, setActions] = useState<Action[]>([]);
  const [householdsMap, setHouseholdsMap] = useState<Map<string, Household>>(
    new Map()
  );
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = async () => {
    const repos = getRepositories();
    // Isolasi hak akses ketat: hanya muat data RT milik Kader
    const [rtHouseholds, rtActions] = await Promise.all([
      repos.households.listByRt(rt),
      repos.actions.list({ rt }),
    ]);
    setHouseholdsMap(new Map(rtHouseholds.map((h) => [h.id, h])));
    setActions(rtActions);
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rt]);

  const pendingActions = actions.filter((a) => a.status === 'pending');
  const reviewedActions = actions.filter((a) => a.status !== 'pending');
  const visibleList = tab === 'pending' ? pendingActions : reviewedActions;

  const handleApprove = async (action: Action) => {
    setBusyId(action.id);
    setFeedback(null);
    try {
      const repos = getRepositories();
      await repos.actions.review({
        action_id: action.id,
        verifier_id: userId,
        decision: 'approved',
      });
      const hhName =
        householdsMap.get(action.household_id)?.nama_keluarga ?? 'Warga';
      const poin = ACTION_POINTS[action.jenis_aksi] ?? 10;
      setFeedback(
        `Bukti ${hhName} disetujui. +${poin} poin otomatis ditambahkan ke buku poin keluarga.`
      );
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (action: Action) => {
    if (rejectReason.trim().length < 3) {
      setRejectError('Alasan penolakan wajib diisi minimal 3 karakter.');
      return;
    }
    setBusyId(action.id);
    setRejectError(null);
    setFeedback(null);
    try {
      const repos = getRepositories();
      await repos.actions.review({
        action_id: action.id,
        verifier_id: userId,
        decision: 'rejected',
        alasan_tolak: rejectReason.trim(),
      });
      const hhName =
        householdsMap.get(action.household_id)?.nama_keluarga ?? 'Warga';
      setFeedback(`Bukti ${hhName} ditolak dengan alasan tercatat.`);
      setRejectingId(null);
      setRejectReason('');
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <NeuCard variant="raised" padding="md" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
            Verifikasi Kader · {rt}
          </p>
          <h1 className="text-2xl font-extrabold text-[#1F2D27] mt-0.5">
            Antrean Verifikasi Foto
          </h1>
          <p className="text-sm text-[#4F6158] mt-1">
            Periksa bukti aksi warga {rt}. Menyetujui foto otomatis menambah poin
            keluarga ke ledger.
          </p>
        </div>

        <div className="rounded-2xl bg-[#F2B33D] text-[#1F2D27] px-5 py-3 shadow-[4px_4px_8px_#B5C2BA,-4px_-4px_8px_#FFFFFF] text-center">
          <p className="text-xs font-bold">Menunggu verifikasi</p>
          <p className="text-2xl font-extrabold tabular-nums">
            {pendingActions.length}
          </p>
        </div>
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

      <NeuTabBar
        ariaLabel="Filter status verifikasi foto"
        activeId={tab}
        onChange={setTab}
        items={[
          {
            id: 'pending',
            label: `Menunggu (${pendingActions.length})`,
            icon: <Clock className="w-4 h-4" aria-hidden="true" />,
          },
          {
            id: 'riwayat',
            label: `Riwayat (${reviewedActions.length})`,
            icon: <CheckCircle2 className="w-4 h-4" aria-hidden="true" />,
          },
        ]}
      />

      {loading ? (
        <NeuCard variant="raised" className="h-32 animate-pulse">
          <span className="sr-only">Memuat antrean verifikasi...</span>
        </NeuCard>
      ) : visibleList.length === 0 ? (
        <NeuCard variant="inset" padding="lg" className="text-center space-y-2">
          <p className="text-base font-bold text-[#1F2D27]">
            {tab === 'pending'
              ? `Semua bukti foto warga ${rt} sudah diperiksa!`
              : 'Belum ada riwayat verifikasi.'}
          </p>
          <p className="text-sm text-[#4F6158]">
            Foto bukti baru dari warga {rt} akan langsung muncul di antrean ini.
          </p>
        </NeuCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleList.map((act) => {
            const hh = householdsMap.get(act.household_id);
            const actionInfo = ACTION_LABELS[act.jenis_aksi];
            const poin = ACTION_POINTS[act.jenis_aksi] ?? 10;
            const isRejectOpen = rejectingId === act.id;
            const isBusy = busyId === act.id;

            return (
              <NeuCard
                key={act.id}
                variant="raised"
                padding="md"
                className="flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4">
                  <img
                    src={act.foto_url}
                    alt={`Foto bukti ${hh?.nama_keluarga ?? 'warga'}`}
                    className="w-24 h-24 rounded-2xl object-cover shrink-0 bg-[#D7E1DB] shadow-inner"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-base font-extrabold text-[#1F2D27]">
                        {hh?.nama_keluarga ?? 'Warga'}
                      </p>
                      <span className="text-xs font-extrabold text-[#0F6B53] bg-[#D7E1DB] px-2.5 py-0.5 rounded-full">
                        +{poin} poin
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F6B53]">
                      {actionInfo?.title ?? act.jenis_aksi}
                    </p>
                    <p className="text-xs text-[#4F6158]">
                      Tanggal: {act.tanggal} · {hh?.rt ?? rt}
                    </p>
                    {act.catatan && (
                      <p className="text-xs text-[#1F2D27] italic">
                        "{act.catatan}"
                      </p>
                    )}
                    {act.status === 'rejected' && act.alasan_tolak && (
                      <p className="text-xs font-semibold text-[#B42318]">
                        Alasan ditolak: {act.alasan_tolak}
                      </p>
                    )}
                  </div>
                </div>

                {act.status === 'pending' ? (
                  <div className="space-y-3 pt-2 border-t border-[#B5C2BA]/50">
                    {isRejectOpen ? (
                      <div className="space-y-3">
                        <NeuInput
                          label="Alasan penolakan (wajib)"
                          value={rejectReason}
                          onChange={(e) => {
                            setRejectReason(e.target.value);
                            setRejectError(null);
                          }}
                          placeholder="Contoh: Foto buram / wadah plastik belum terlihat"
                          error={rejectError ?? undefined}
                        />
                        <div className="flex flex-wrap gap-2">
                          <NeuButton
                            variant="danger"
                            disabled={isBusy}
                            onClick={() => void handleConfirmReject(act)}
                          >
                            <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                            <span>Konfirmasi Tolak</span>
                          </NeuButton>
                          <NeuButton
                            variant="secondary"
                            disabled={isBusy}
                            onClick={() => {
                              setRejectingId(null);
                              setRejectReason('');
                              setRejectError(null);
                            }}
                          >
                            Batal
                          </NeuButton>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2.5">
                        <NeuButton
                          variant="primary"
                          disabled={isBusy}
                          onClick={() => void handleApprove(act)}
                          className="flex-1"
                        >
                          <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                          <span>Setujui (+{poin} poin)</span>
                        </NeuButton>
                        <NeuButton
                          variant="danger"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(act.id);
                            setRejectReason('');
                            setRejectError(null);
                          }}
                        >
                          <XCircle className="w-5 h-5" aria-hidden="true" />
                          <span>Tolak</span>
                        </NeuButton>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-2 border-t border-[#B5C2BA]/50 flex items-center justify-between">
                    <span
                      className={[
                        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold',
                        act.status === 'approved'
                          ? 'bg-[#0F6B53] text-white'
                          : 'bg-[#B42318] text-white',
                      ].join(' ')}
                    >
                      {act.status === 'approved' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Disetujui
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Ditolak
                        </>
                      )}
                    </span>
                    <span className="text-xs text-[#4F6158]">
                      Diverifikasi oleh Kader {rt}
                    </span>
                  </div>
                )}
              </NeuCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
