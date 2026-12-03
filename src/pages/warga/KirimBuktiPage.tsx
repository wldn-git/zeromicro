import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { NeuButton, NeuCard, NeuInput } from '../../components/neu';
import { toWibDateString } from '../../domain/date';
import {
  ACTION_LABELS,
  ACTION_POINTS,
  calculateStreakDays,
} from '../../domain/gamification';
import type { Action, ActionType } from '../../domain/types';
import { getDataRepos } from '../../data';
import {
  compressImageFile,
  formatKb,
  type CompressedImageResult,
} from '../../services/imageCompressor';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSyncStore } from '../../stores/useSyncStore';

const ACTION_OPTIONS: ActionType[] = [
  'tas_belanja',
  'tumbler',
  'wadah_makan',
  'lainnya',
];

export function KirimBuktiPage() {
  const { householdId, householdName } = useAuthStore();
  const { isOnline, pendingCount, lastSyncedAt } = useSyncStore();

  const [selectedAction, setSelectedAction] = useState<ActionType>('tas_belanja');
  const [catatan, setCatatan] = useState('');
  const [photo, setPhoto] = useState<CompressedImageResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    offline: boolean;
    pointsEstimate: number;
    streak: number;
  } | null>(null);

  const [history, setHistory] = useState<Action[]>([]);
  const [pendingSyncIds, setPendingSyncIds] = useState<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadHistory = async () => {
    const repos = getDataRepos();
    const [actions, pendingIds] = await Promise.all([
      repos.actions.list({ householdId }),
      repos.getPendingRecordIds
        ? repos.getPendingRecordIds()
        : Promise.resolve(new Set<string>()),
    ]);
    setHistory(actions);
    setPendingSyncIds(pendingIds);
  };

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [householdId, pendingCount, lastSyncedAt]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setCompressing(true);
    try {
      const compressed = await compressImageFile(file);
      setPhoto(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses foto.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessInfo(null);

    if (!photo) {
      setErrorMsg('Silakan ambil atau pilih foto bukti terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const repos = getDataRepos();
      const photoId = crypto.randomUUID();
      await repos.media.saveLocalPhoto({
        id: photoId,
        dataUrl: photo.dataUrl,
        mimeType: photo.mimeType,
        sizeBytes: photo.sizeBytes,
        createdAt: new Date().toISOString(),
      });

      const todayWib = toWibDateString();
      const actionId = crypto.randomUUID();
      await repos.actions.submit({
        id: actionId,
        household_id: householdId,
        tanggal: todayWib,
        jenis_aksi: selectedAction,
        catatan: catatan.trim() || undefined,
        foto_url: photo.dataUrl,
        local_photo_id: photoId,
      });

      const updatedActions = await repos.actions.list({ householdId });
      const newStreak = calculateStreakDays(
        updatedActions,
        householdId,
        todayWib,
        ['approved', 'pending']
      );

      const offlineNow =
        typeof navigator !== 'undefined' ? !navigator.onLine : !isOnline;

      setSuccessInfo({
        offline: offlineNow,
        pointsEstimate: ACTION_POINTS[selectedAction],
        streak: newStreak,
      });
      setPhoto(null);
      setCatatan('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadHistory();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyimpan bukti aksi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <NeuCard variant="raised" padding="md" className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
          {householdName}
        </p>
        <h1 className="text-xl font-extrabold text-[#1F2D27]">
          Kirim bukti aksi hari ini
        </h1>
        <p className="text-xs text-[#4F6158]">
          Pilih kegiatan kurangi plastik lalu unggah foto. Foto otomatis
          dikompres agar hemat kuota.
        </p>
      </NeuCard>

      {successInfo && (
        <NeuCard
          variant="raised-sm"
          padding="md"
          role="status"
          aria-live="polite"
          className={[
            'zm-pop border-2',
            successInfo.offline
              ? 'border-[#F2B33D] bg-[#F2B33D]/25'
              : 'border-[#0F6B53] bg-[#0F6B53]/10',
          ].join(' ')}
        >
          <div className="flex items-start gap-3">
            <div
              className={[
                'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                successInfo.offline
                  ? 'bg-[#F2B33D] text-[#1F2D27]'
                  : 'bg-[#0F6B53] text-white',
              ].join(' ')}
            >
              {successInfo.offline ? (
                <Clock className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-1">
              <p className="text-sm font-extrabold text-[#1F2D27]">
                {successInfo.offline
                  ? 'Tersimpan di HP — Menunggu sinkron'
                  : 'Bukti berhasil dikirim!'}
              </p>
              <p className="text-xs text-[#1F2D27] leading-relaxed">
                {successInfo.offline
                  ? 'Bukti aksi sudah aman di HP dan akan dikirim otomatis saat koneksi internet kembali.'
                  : `Calon tambahan +${successInfo.pointsEstimate} poin setelah disetujui Kader RT. Seri aksi Anda kini ${successInfo.streak} hari!`}
              </p>
            </div>
          </div>
        </NeuCard>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Langkah 1: Pilih aksi */}
        <NeuCard variant="raised" padding="md" className="space-y-3">
          <h2 className="text-base font-extrabold text-[#1F2D27]">
            1. Pilih aksi
          </h2>

          <div
            role="radiogroup"
            aria-label="Pilih jenis aksi pengurangan plastik"
            className="space-y-2.5"
          >
            {ACTION_OPTIONS.map((type) => {
              const info = ACTION_LABELS[type];
              const isSelected = selectedAction === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedAction(type)}
                  className={[
                    'w-full min-h-[56px] text-left rounded-2xl p-3.5 flex items-center justify-between gap-3 transition-all duration-150',
                    isSelected
                      ? 'neu-inset-sm bg-[#D7E1DB] border-2 border-[#0F6B53]'
                      : 'neu-raised-sm border-2 border-transparent hover:bg-[#D7E1DB]/40',
                  ].join(' ')}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={[
                        'w-6 h-6 rounded-full flex items-center justify-center shrink-0 border-2',
                        isSelected
                          ? 'bg-[#0F6B53] border-[#0F6B53] text-white'
                          : 'border-[#4F6158] bg-transparent',
                      ].join(' ')}
                      aria-hidden="true"
                    >
                      {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#1F2D27]">
                        {info.title}
                      </p>
                      <p className="text-xs text-[#4F6158]">{info.subtitle}</p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold text-[#0F6B53] shrink-0">
                    +{ACTION_POINTS[type]} poin
                  </span>
                </button>
              );
            })}
          </div>

          {selectedAction === 'lainnya' && (
            <div className="pt-2">
              <NeuInput
                label="Ceritakan aksi Anda (opsional)"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Beli gorengan pakai piring dari rumah"
              />
            </div>
          )}
        </NeuCard>

        {/* Langkah 2: Unggah foto bukti */}
        <NeuCard variant="raised" padding="md" className="space-y-3">
          <h2 className="text-base font-extrabold text-[#1F2D27]">
            2. Unggah foto bukti
          </h2>

          <input
            ref={fileInputRef}
            id="bukti-photo-input"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="sr-only"
          />

          {photo ? (
            <div className="space-y-3">
              <div className="rounded-2xl overflow-hidden neu-inset-sm p-2">
                <img
                  src={photo.dataUrl}
                  alt="Pratinjau foto bukti aksi"
                  className="w-full max-h-64 object-cover rounded-xl"
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#4F6158]">
                <span>
                  Ukuran siap kirim:{' '}
                  <strong className="text-[#0F6B53]">
                    {formatKb(photo.sizeBytes)}
                  </strong>{' '}
                  (asli {formatKb(photo.originalSizeBytes)})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPhoto(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="min-h-[48px] px-3 rounded-xl text-[#B42318] font-bold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  Ganti foto
                </button>
              </div>
            </div>
          ) : (
            <label
              htmlFor="bukti-photo-input"
              className="min-h-[128px] rounded-2xl neu-inset-sm border-2 border-dashed border-[#0F6B53]/50 p-5 flex flex-col items-center justify-center gap-2 text-center cursor-pointer hover:bg-[#D7E1DB]/40"
            >
              <div className="w-12 h-12 rounded-full bg-[#0F6B53] text-white flex items-center justify-center">
                <ImagePlus className="w-6 h-6" aria-hidden="true" />
              </div>
              <span className="text-sm font-bold text-[#1F2D27]">
                {compressing
                  ? 'Mengompres foto...'
                  : 'Klik untuk mengambil atau memilih foto'}
              </span>
              <span className="text-xs text-[#4F6158]">
                Foto tas belanja, tumbler, atau wadah makan Anda
              </span>
            </label>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs font-bold text-[#B42318]">
              {errorMsg}
            </p>
          )}

          <NeuButton
            type="submit"
            variant="primary"
            fullWidth
            disabled={submitting || compressing}
          >
            <Camera className="w-5 h-5" aria-hidden="true" />
            <span>
              {submitting
                ? 'Menyimpan...'
                : isOnline
                  ? 'Kirim Bukti'
                  : 'Simpan Offline (Menunggu Sinkron)'}
            </span>
          </NeuButton>
        </NeuCard>
      </form>

      {/* Riwayat Kiriman Keluarga */}
      <NeuCard variant="raised" padding="md" className="space-y-3">
        <h2 className="text-base font-extrabold text-[#1F2D27]">
          Riwayat bukti keluarga ({history.length})
        </h2>

        {history.length === 0 ? (
          <p className="text-sm text-[#4F6158]">
            Belum ada bukti yang dikirim. Mulai hari ini!
          </p>
        ) : (
          <ul className="space-y-2.5">
            {history.slice(0, 8).map((item) => {
              const waitingSync = pendingSyncIds.has(item.id);
              const title =
                ACTION_LABELS[item.jenis_aksi]?.title ?? item.jenis_aksi;
              return (
                <li
                  key={item.id}
                  className="rounded-2xl neu-raised-sm p-3 flex items-center gap-3"
                >
                  <img
                    src={item.foto_url}
                    alt={title}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#D7E1DB]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-[#1F2D27] truncate">
                      {title}
                    </p>
                    <p className="text-xs text-[#4F6158]">{item.tanggal}</p>
                    {item.status === 'rejected' && item.alasan_tolak && (
                      <p className="text-xs font-semibold text-[#B42318]">
                        Ditolak: {item.alasan_tolak}
                      </p>
                    )}
                  </div>
                  {waitingSync ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#F2B33D] text-[#1F2D27] shrink-0">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Menunggu sinkron
                    </span>
                  ) : item.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#0F6B53] text-white shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Disetujui
                    </span>
                  ) : item.status === 'rejected' ? (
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
        )}
      </NeuCard>
    </div>
  );
}
