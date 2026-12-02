import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CloudRain,
  Droplets,
  ImagePlus,
  Map as MapIcon,
  MapPin,
  PlusCircle,
  Sparkles,
  Trash2,
  Wind,
} from 'lucide-react';
import { FindingsMap } from '../../components/map/FindingsMap';
import { NeuButton, NeuCard, NeuInput, NeuTabBar } from '../../components/neu';
import { toWibDateString } from '../../domain/date';
import type {
  Observation,
  ObservationType,
  ParticleDominance,
} from '../../domain/types';
import { getRepositories } from '../../repositories';
import {
  compressImageFile,
  formatKb,
  type CompressedImageResult,
} from '../../services/imageCompressor';
import { useAuthStore } from '../../stores/useAuthStore';

const OBS_TYPES: { id: ObservationType; label: string; icon: typeof Droplets }[] = [
  { id: 'air_got', label: 'Air got', icon: Droplets },
  { id: 'air_hujan', label: 'Air hujan', icon: CloudRain },
  { id: 'udara_pm25', label: 'Udara (PM2.5)', icon: Wind },
];

const DOMINANCE_OPTIONS: { id: ParticleDominance; label: string; desc: string }[] = [
  { id: 'serat', label: 'Serat', desc: 'Benang tipis sintetis' },
  { id: 'fragmen', label: 'Fragmen', desc: 'Pecahan plastik keras' },
  { id: 'film', label: 'Film tipis', desc: 'Potongan tipis kantong' },
];

export function AmatiPage() {
  const { rt } = useAuthStore();
  const [view, setView] = useState<'peta' | 'catat'>('peta');
  const [observations, setObservations] = useState<Observation[]>([]);
  const [selectedObsId, setSelectedObsId] = useState<string | undefined>();

  // Form state
  const [jenis, setJenis] = useState<ObservationType>('air_got');
  const [lokasi, setLokasi] = useState('');
  const [jumlahPartikel, setJumlahPartikel] = useState('10');
  const [dominasi, setDominasi] = useState<ParticleDominance>('serat');
  const [pm25, setPm25] = useState('25');
  const [lat, setLat] = useState('-7.7964');
  const [lng, setLng] = useState('110.3704');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [photo, setPhoto] = useState<CompressedImageResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadObservations = async () => {
    const repos = getRepositories();
    const list = await repos.observations.list();
    setObservations(list);
  };

  useEffect(() => {
    void loadObservations();
  }, []);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS tidak tersedia di perangkat; gunakan titik default RT.');
      return;
    }
    setGpsStatus('Mengambil koordinat GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setGpsStatus('Koordinat GPS berhasil diambil.');
      },
      () => {
        setGpsStatus('Izin lokasi tidak diberikan; gunakan titik default RT.');
      },
      { timeout: 6000 }
    );
  };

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
        err instanceof Error ? err.message : 'Gagal memproses foto sampel.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const parsedParticles = Number(jumlahPartikel);
    if (Number.isNaN(parsedParticles) || parsedParticles < 0) {
      setErrorMsg('Jumlah partikel harus angka 0 atau lebih.');
      return;
    }

    const parsedPm25 = jenis === 'udara_pm25' ? Number(pm25) : undefined;
    if (
      jenis === 'udara_pm25' &&
      (parsedPm25 === undefined || Number.isNaN(parsedPm25) || parsedPm25 < 0)
    ) {
      setErrorMsg('Nilai PM2.5 wajib diisi dengan angka valid.');
      return;
    }

    setSubmitting(true);
    try {
      const repos = getRepositories();
      let photoId: string | undefined;
      let fotoUrl = '/icons/icon-192.png';

      if (photo) {
        photoId = crypto.randomUUID();
        await repos.media.saveLocalPhoto({
          id: photoId,
          dataUrl: photo.dataUrl,
          mimeType: photo.mimeType,
          sizeBytes: photo.sizeBytes,
          createdAt: new Date().toISOString(),
        });
        fotoUrl = photo.dataUrl;
      }

      const created = await repos.observations.submit({
        id: crypto.randomUUID(),
        rt: rt === 'Semua RT' ? 'RT 03' : rt,
        jenis,
        lat: Number(lat) || -7.7964,
        lng: Number(lng) || 110.3704,
        jumlah_partikel: parsedParticles,
        dominasi,
        pm25: parsedPm25,
        lokasi_catatan: lokasi.trim() || `Pengamatan warga ${rt}`,
        foto_url: fotoUrl,
        local_photo_id: photoId,
        tanggal: toWibDateString(),
      });

      await loadObservations();
      setSelectedObsId(created.id);
      setSuccessMsg(
        'Pengamatan berhasil disimpan dan ditampilkan di Peta Temuan!'
      );
      setLokasi('');
      setPhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setView('peta');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-8">
      <NeuCard variant="raised" padding="md" className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
          Citizen Science · {rt}
        </p>
        <h1 className="text-xl font-extrabold text-[#1F2D27]">
          Amati Mikroplastik & Peta Temuan
        </h1>
        <p className="text-xs text-[#4F6158]">
          Pantau kondisi air got, air hujan, dan udara sekitar RT bersama warga.
        </p>
      </NeuCard>

      {successMsg && (
        <NeuCard
          variant="raised-sm"
          padding="sm"
          role="status"
          aria-live="polite"
          className="zm-pop border-2 border-[#0F6B53] bg-[#0F6B53]/10 flex items-center gap-2.5 px-4 py-3"
        >
          <Sparkles className="w-5 h-5 text-[#0F6B53] shrink-0" aria-hidden="true" />
          <p className="text-sm font-bold text-[#1F2D27]">{successMsg}</p>
        </NeuCard>
      )}

      <NeuTabBar
        ariaLabel="Pilih tampilan Amati"
        activeId={view}
        onChange={setView}
        items={[
          {
            id: 'peta',
            label: `Peta Temuan (${observations.length})`,
            icon: <MapIcon className="w-4 h-4" aria-hidden="true" />,
          },
          {
            id: 'catat',
            label: 'Catat Pengamatan',
            icon: <PlusCircle className="w-4 h-4" aria-hidden="true" />,
          },
        ]}
      />

      {view === 'peta' ? (
        <FindingsMap
          observations={observations}
          initialSelectedId={selectedObsId}
          compact
        />
      ) : (
        <form onSubmit={handleSubmit}>
          <NeuCard variant="raised" padding="md" className="space-y-4">
            <div
              role="note"
              className="rounded-2xl bg-[#F2B33D]/35 border border-[#F2B33D] px-3.5 py-2.5 flex items-center gap-2 text-xs font-bold text-[#1F2D27]"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Hasil indikatif, bukan pengukuran laboratorium.</span>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-[#1F2D27]">
                1. Jenis pengamatan
              </p>
              <div
                role="radiogroup"
                aria-label="Jenis pengamatan"
                className="grid grid-cols-3 gap-2"
              >
                {OBS_TYPES.map(({ id, label, icon: Icon }) => {
                  const selected = jenis === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setJenis(id)}
                      className={[
                        'min-h-[56px] p-2.5 rounded-2xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-all duration-150',
                        selected
                          ? 'neu-inset-sm bg-[#D7E1DB] text-[#0F6B53] border-2 border-[#0F6B53]'
                          : 'neu-raised-sm text-[#1F2D27] border-2 border-transparent',
                      ].join(' ')}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <NeuInput
              label="Lokasi pengamatan"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              placeholder="Contoh: Saluran belakang balai warga RT 03"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NeuInput
                label="Jumlah partikel terlihat"
                type="number"
                min={0}
                value={jumlahPartikel}
                onChange={(e) => setJumlahPartikel(e.target.value)}
              />
              {jenis === 'udara_pm25' && (
                <NeuInput
                  label="Nilai PM2.5 (µg/m³)"
                  type="number"
                  min={0}
                  value={pm25}
                  onChange={(e) => setPm25(e.target.value)}
                  helperText="Input manual dari sensor udara portabel"
                />
              )}
            </div>

            <div className="space-y-2">
              <p className="text-sm font-bold text-[#1F2D27]">
                Dominasi tipe partikel
              </p>
              <div
                role="radiogroup"
                aria-label="Dominasi tipe partikel"
                className="grid grid-cols-3 gap-2"
              >
                {DOMINANCE_OPTIONS.map((opt) => {
                  const selected = dominasi === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setDominasi(opt.id)}
                      className={[
                        'min-h-[56px] p-2.5 rounded-2xl text-left transition-all duration-150',
                        selected
                          ? 'neu-inset-sm bg-[#D7E1DB] border-2 border-[#0F6B53]'
                          : 'neu-raised-sm border-2 border-transparent',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-[#1F2D27]">
                          {opt.label}
                        </span>
                        {selected && (
                          <Check
                            className="w-3.5 h-3.5 text-[#0F6B53] stroke-[3]"
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p className="text-[11px] text-[#4F6158] mt-0.5">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-[#1F2D27]">
                  Koordinat GPS
                </span>
                <NeuButton variant="secondary" onClick={handleGetGps}>
                  <MapPin className="w-4 h-4" aria-hidden="true" />
                  <span>Ambil GPS</span>
                </NeuButton>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NeuInput
                  label="Lintang (Lat)"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                />
                <NeuInput
                  label="Bujur (Lng)"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                />
              </div>
              {gpsStatus && (
                <p className="text-xs text-[#4F6158]">{gpsStatus}</p>
              )}
            </div>

            <div className="space-y-2">
              <span className="block text-sm font-bold text-[#1F2D27]">
                Foto pengamatan (opsional)
              </span>
              <input
                ref={fileInputRef}
                id="amati-photo-input"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="sr-only"
              />
              {photo ? (
                <div className="space-y-2">
                  <img
                    src={photo.dataUrl}
                    alt="Pratinjau foto pengamatan"
                    className="w-full max-h-48 object-cover rounded-2xl"
                  />
                  <div className="flex items-center justify-between text-xs text-[#4F6158]">
                    <span>Terkompresi: {formatKb(photo.sizeBytes)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPhoto(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                      className="min-h-[48px] px-3 text-[#B42318] font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Hapus
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="amati-photo-input"
                  className="min-h-[92px] rounded-2xl neu-inset-sm border-2 border-dashed border-[#0F6B53]/50 p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center"
                >
                  <ImagePlus className="w-6 h-6 text-[#0F6B53]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#1F2D27]">
                    {compressing
                      ? 'Mengompres foto...'
                      : 'Ambil atau pilih foto sampel'}
                  </span>
                </label>
              )}
            </div>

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
              <PlusCircle className="w-5 h-5" aria-hidden="true" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan Pengamatan'}</span>
            </NeuButton>
          </NeuCard>
        </form>
      )}
    </div>
  );
}
