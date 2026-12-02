import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuthStore';

interface PlaceholderProps {
  title: string;
  subtitle: string;
  phaseNote: string;
}

function PlaceholderCard({ title, subtitle, phaseNote }: PlaceholderProps) {
  const { householdName, rt, rw } = useAuthStore();
  return (
    <section className="rounded-3xl bg-[#E3EAE5] p-6 shadow-[8px_8px_16px_#B5C2BA,-8px_-8px_16px_#FFFFFF] space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#0F6B53]">
        {rt} · {rw} — {householdName}
      </p>
      <h1 className="text-2xl font-bold text-[#1F2D27]">{title}</h1>
      <p className="text-sm text-[#4F6158] leading-relaxed">{subtitle}</p>
      <div className="pt-2 flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-[#D7E1DB] text-[#1F2D27] text-xs font-semibold">
          {phaseNote}
        </span>
        <Link
          to="/pasang"
          className="min-h-[48px] inline-flex items-center px-4 rounded-xl bg-[#0F6B53] text-white text-sm font-semibold"
        >
          Buka Halaman Pasang Aplikasi (QR)
        </Link>
      </div>
    </section>
  );
}

export function WargaHomePage() {
  return (
    <PlaceholderCard
      title="Beranda Warga"
      subtitle="Ringkasan poin keluarga, seri aksi harian, tantangan minggu ini, dan progres RT akan tampil di sini."
      phaseNote="Kerangka Fase 1 · UI lengkap dibangun di Fase 5"
    />
  );
}

export function WargaBuktiPage() {
  return (
    <PlaceholderCard
      title="Kirim Bukti Aksi"
      subtitle="Pilih aksi pengurangan plastik sekali pakai dan unggah foto (otomatis terkompresi & siap offline)."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 5"
    />
  );
}

export function WargaAmatiPage() {
  return (
    <PlaceholderCard
      title="Amati Mikroplastik"
      subtitle="Catat temuan air got, air hujan, atau udara (PM2.5) dan lihat peta temuan warga. Hasil indikatif, bukan pengukuran laboratorium."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 7"
    />
  );
}

export function WargaPeringkatPage() {
  return (
    <PlaceholderCard
      title="Peringkat & Lencana RT"
      subtitle="Pantau peringkat partisipasi antar RT di RW 05 dan koleksi lencana warga."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 8"
    />
  );
}

export function KaderVerifikasiPage() {
  return (
    <PlaceholderCard
      title="Antrean Verifikasi Foto"
      subtitle="Periksa foto aksi warga RT 03 dan setujui atau tolak dengan alasan yang jelas."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 6"
    />
  );
}

export function KaderDaftarKkPage() {
  return (
    <PlaceholderCard
      title="Daftar KK RT 03"
      subtitle="Pantau poin keluarga, seri aksi, dan keaktifan mingguan warga di RT 03."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 6"
    />
  );
}

export function KaderArisanPage() {
  return (
    <PlaceholderCard
      title="Checklist Arisan & Lencana"
      subtitle="Pandu checklist mingguan saat arisan hari Minggu dan berikan lencana jika seluruh syarat terpenuhi."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 6"
    />
  );
}

export function KaderSampelPage() {
  return (
    <PlaceholderCard
      title="Sampel Air Got Bulanan"
      subtitle="Catat hasil pengamatan sampel air got bulanan RT 03. Hasil indikatif, bukan pengukuran laboratorium."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 6"
    />
  );
}

export function KoordinatorDasborPage() {
  return (
    <PlaceholderCard
      title="Dasbor Koordinator RW 05"
      subtitle="Pantau KPI gabungan, grafik tren mingguan antar RT, dan buat Ringkasan Musyawarah Desa (read-only)."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 9"
    />
  );
}

export function KoordinatorPetaPage() {
  return (
    <PlaceholderCard
      title="Peta Temuan Gabungan"
      subtitle="Peta sebaran pengamatan mikroplastik lintas RT (read-only). Hasil indikatif, bukan pengukuran laboratorium."
      phaseNote="Kerangka Fase 1 · Fitur lengkap dibangun di Fase 9"
    />
  );
}
