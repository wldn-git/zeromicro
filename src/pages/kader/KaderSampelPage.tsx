import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Droplets,
  ImagePlus,
  MapPin,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { NeuButton, NeuCard, NeuInput } from '../../components/neu';
import { toWibDateString } from '../../domain/date';
import type { Observation, ParticleDominance } from '../../domain/types';
import { getRepositories } from '../../repositories';
import {
  compressImageFile,
  formatKb,
  type CompressedImageResult,
} from '../../services/imageCompressor';
import { useAuthStore } from '../../stores/useAuthStore';

const DOMINANCE_OPTIONS: {
  id: ParticleDominance;
  label: string;
  desc: string;
}[] = [
  { id: 'serat', label: 'Serat', desc: 'Benang tipis (mis. cucian/kain sintetis)' },
  { id: 'fragmen', label: 'Fragmen', desc: 'Pecahan plastik keras' },
  { id: 'film', label: 'Film tipis', desc: 'Potongan tipis kantong/bungkus' },
];

export function KaderSampelPage() {
  const { rt } = useAuthStore();
  const [lokasi, setLokasi] = useState(`Saluran belakang balai warga ${rt}`);
  const [jumlahPartikel, setJumlahPartikel] = useState('12');
  const [dominasi, setDominasi] = useState<ParticleDominance>('serat');
  const [lat, setLat] = useState('-7.7964');
  const [lng, setLng] = useState('110.3704');
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [photo, setPhoto] = useState<CompressedImageResult | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [samples, setSamples] = useState<Observation[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSamples = async () => {
    const repos = getRepositories();
    // Isolasi hak akses: hanya sampel air got milik RT Kader
    const list = await repos.observations.list({ rt, jenis: 'air_got' });
    setSamples(list);
  };

  useEffect(() => {
    void loadSamples();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rt]);

  const handleGetGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS tidak tersedia di browser; menggunakan titik default RT.');
      return;
    }
    setGpsStatus('Mengambil titik GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setGpsStatus('Koordinat GPS berhasil diperbarui.');
      },
      () => {
        setGpsStatus('Izin lokasi ditolak/gagal; tetap memakai titik default RT.');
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
    if (!lokasi.trim()) {
      setErrorMsg('Lokasi saluran air got wajib diisi.');
      return;
    }
    if (Number.isNaN(parsedParticles) || parsedParticles < 0) {
      setErrorMsg('Jumlah partikel harus berupa angka 0 atau lebih.');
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

      await repos.observations.submit({
        id: crypto.randomUUID(),
        rt,
        jenis: 'air_got',
        lat: Number(lat) || -7.7964,
        lng: Number(lng) || 110.3704,
        jumlah_partikel: parsedParticles,
        dominasi,
        lokasi_catatan: lokasi.trim(),
        foto_url: fotoUrl,
        local_photo_id: photoId,
        tanggal: toWibDateString(),
      });

      setSuccessMsg(
        `Pengamatan sampel air got ${rt} berhasil dicatat (${parsedParticles} partikel, dominan ${dominasi}).`
      );
      setPhoto(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadSamples();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <NeuCard variant="raised" padding="md" className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wide text-[#0F6B53]">
          Pengamatan Bulanan · {rt}
        </p>
        <h1 className="text-2xl font-extrabold text-[#1F2D27]">
          Catat Sampel Air Got Bulanan
        </h1>
        <div
          role="note"
          className="rounded-2xl bg-[#F2B33D]/35 border border-[#F2B33D] px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#1F2D27]"
        >
          <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>Hasil indikatif, bukan pengukuran laboratorium.</span>
        </div>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSubmit}>
          <NeuCard variant="raised" padding="md" className="space-y-4">
            <h2 className="text-base font-extrabold text-[#1F2D27]">
              Formulir Pengamatan Air Got ({rt})
            </h2>

            <NeuInput
              label="Lokasi saluran / titik sampel"
              value={lokasi}
              onChange={(e) => setLokasi(e.target.value)}
              placeholder="Contoh: Saluran belakang balai warga RT 03"
            />

            <NeuInput
              label="Jumlah partikel terlihat (perkiraan)"
              type="number"
              min={0}
              value={jumlahPartikel}
              onChange={(e) => setJumlahPartikel(e.target.value)}
              helperText="Hitung partikel mencurigakan yang terlihat pada saringan."
            />

            <div className="space-y-2">
              <p className="text-sm font-bold text-[#1F2D27]">
                Dominasi bentuk partikel
              </p>
              <div
                role="radiogroup"
                aria-label="Dominasi bentuk partikel"
                className="grid grid-cols-1 sm:grid-cols-3 gap-2"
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
                        'min-h-[56px] p-3 rounded-2xl text-left transition-all duration-150',
                        selected
                          ? 'neu-inset-sm bg-[#D7E1DB] border-2 border-[#0F6B53]'
                          : 'neu-raised-sm border-2 border-transparent',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold text-[#1F2D27]">
                          {opt.label}
                        </span>
                        {selected && (
                          <Check
                            className="w-4 h-4 text-[#0F6B53] stroke-[3]"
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
                  Koordinat titik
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
                Foto sampel (opsional)
              </span>
              <input
                ref={fileInputRef}
                id="sampel-photo-input"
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
                    alt="Pratinjau foto sampel air got"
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
                      Hapus foto
                    </button>
                  </div>
                </div>
              ) : (
                <label
                  htmlFor="sampel-photo-input"
                  className="min-h-[96px] rounded-2xl neu-inset-sm border-2 border-dashed border-[#0F6B53]/50 p-4 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-center"
                >
                  <ImagePlus className="w-6 h-6 text-[#0F6B53]" aria-hidden="true" />
                  <span className="text-sm font-bold text-[#1F2D27]">
                    {compressing
                      ? 'Mengompres foto...'
                      : 'Ambil atau pilih foto saringan air got'}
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
              <Droplets className="w-5 h-5" aria-hidden="true" />
              <span>{submitting ? 'Menyimpan...' : 'Simpan Pengamatan Air Got'}</span>
            </NeuButton>
          </NeuCard>
        </form>

        {/* Daftar Riwayat Sampel Air Got RT */}
        <NeuCard variant="raised" padding="md" className="space-y-3 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-[#1F2D27]">
              Riwayat Sampel Air Got {rt} ({samples.length})
            </h2>
          </div>

          {samples.length === 0 ? (
            <p className="text-sm text-[#4F6158]">
              Belum ada catatan sampel air got untuk {rt}.
            </p>
          ) : (
            <ul className="space-y-3">
              {samples.map((obs) => (
                <li
                  key={obs.id}
                  className="rounded-2xl neu-raised-sm p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold text-[#1F2D27]">
                      {obs.jumlah_partikel} partikel terlihat (dominan{' '}
                      {obs.dominasi})
                    </p>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#D7E1DB] text-[#1F2D27]">
                      {obs.tanggal}
                    </span>
                  </div>
                  <p className="text-xs text-[#4F6158]">
                    Lokasi: {obs.lokasi_catatan ?? obs.rt} ({obs.lat.toFixed(4)},{' '}
                    {obs.lng.toFixed(4)})
                  </p>
                  <p className="text-[11px] font-semibold text-[#0F6B53]">
                    Hasil indikatif, bukan pengukuran laboratorium.
                  </p>
                </li>
              ))}
            </ul>
          )}
        </NeuCard>
      </div>
    </div>
  );
}
