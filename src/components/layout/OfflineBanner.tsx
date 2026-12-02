import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { retrySyncQueueNow } from '../../data';
import { getSyncEngine } from '../../repositories';
import { useSyncStore } from '../../stores/useSyncStore';

/**
 * Pil status sinkron ringkas untuk header (menampilkan ikon + teks + badge angka, tidak hanya warna).
 */
export function SyncStatusBadge() {
  const { isOnline, pendingCount, failedCount, isSyncing } = useSyncStore();

  if (failedCount > 0) {
    return (
      <span
        role="status"
        aria-label={`${failedCount} kiriman gagal sinkron`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#B42318] text-white"
      >
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Gagal</span>
        <span className="px-1.5 py-0.5 rounded-full bg-white text-[#B42318] text-[11px] font-extrabold tabular-nums">
          {failedCount}
        </span>
      </span>
    );
  }

  if (pendingCount > 0 || isSyncing) {
    return (
      <span
        role="status"
        aria-label={`${pendingCount} kiriman menunggu sinkron`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#F2B33D] text-[#1F2D27]"
      >
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{isSyncing ? 'Mengirim' : 'Menunggu'}</span>
        <span className="px-1.5 py-0.5 rounded-full bg-[#1F2D27] text-white text-[11px] font-extrabold tabular-nums">
          {pendingCount}
        </span>
      </span>
    );
  }

  if (!isOnline) {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-[#F2B33D] text-[#1F2D27]"
      >
        <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
        <span>Offline</span>
      </span>
    );
  }

  return (
    <span
      role="status"
      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#D7E1DB] text-[#0F6B53]"
    >
      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Terkirim</span>
    </span>
  );
}

/**
 * Banner status sinkron penuh (menunggu / gagal / offline) beserta tombol "Coba lagi".
 */
export function OfflineBanner() {
  const {
    isOnline,
    pendingCount,
    failedCount,
    isSyncing,
    setSyncing,
    markSyncedNow,
  } = useSyncStore();

  const totalWaiting = pendingCount + failedCount;

  if (isOnline && totalWaiting === 0) {
    return null;
  }

  const handleRetry = async () => {
    if (!isOnline || isSyncing) return;
    setSyncing(true);
    try {
      await retrySyncQueueNow();
      const res = await getSyncEngine().flush();
      if (res.synced > 0) {
        markSyncedNow();
      }
    } finally {
      setSyncing(false);
    }
  };

  const hasFailure = failedCount > 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'rounded-2xl px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm font-semibold',
        hasFailure
          ? 'bg-[#B42318] text-white shadow-sm'
          : !isOnline
            ? 'bg-[#F2B33D] text-[#1F2D27] shadow-sm'
            : 'bg-[#D7E1DB] text-[#1F2D27] border border-[#0F6B53]/40',
      ].join(' ')}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {hasFailure ? (
          <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
        ) : !isOnline ? (
          <WifiOff className="w-5 h-5 shrink-0" aria-hidden="true" />
        ) : (
          <Clock className="w-5 h-5 shrink-0 text-[#0F6B53]" aria-hidden="true" />
        )}
        <span className="leading-snug">
          {hasFailure
            ? `${failedCount} kiriman gagal sinkron.${pendingCount > 0 ? ` (${pendingCount} menunggu)` : ''}`
            : !isOnline
              ? pendingCount > 0
                ? `Mode offline · ${pendingCount} kiriman menunggu sinkron saat internet kembali.`
                : 'Mode offline · Bukti aksi tetap bisa dikirim dan disimpan di HP.'
              : `${pendingCount} kiriman menunggu sinkron ke server.`}
        </span>
      </div>

      {isOnline && totalWaiting > 0 && (
        <button
          type="button"
          onClick={() => void handleRetry()}
          disabled={isSyncing}
          className={[
            'min-h-[48px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors',
            hasFailure
              ? 'bg-white text-[#B42318] hover:bg-[#F5F5F5]'
              : 'bg-[#0F6B53] text-white hover:bg-[#0C5A46]',
          ].join(' ')}
        >
          <RotateCcw
            className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isSyncing ? 'Mengirim...' : 'Coba lagi'}</span>
        </button>
      )}
    </div>
  );
}
