import { useState } from 'react';
import { Camera, Droplets, Award, CheckCircle2, ShieldAlert } from 'lucide-react';
import {
  NeuBadge,
  NeuButton,
  NeuCard,
  NeuDayDot,
  NeuInput,
  NeuProgress,
  NeuTabBar,
  NeuToggle,
} from '../components/neu';

const DAY_SAMPLE = [
  { label: 'Sen', completed: true },
  { label: 'Sel', completed: true },
  { label: 'Rab', completed: true },
  { label: 'Kam', completed: true },
  { label: 'Jum', completed: true },
  { label: 'Sab', completed: false, isToday: true },
  { label: 'Min', completed: false },
];

export function DesignSystemPage() {
  const [nameInput, setNameInput] = useState('Keluarga Pak Jawin');
  const [errorInput, setErrorInput] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<'semua' | 'air_got' | 'air_hujan'>('semua');

  return (
    <div className="space-y-6 pb-8">
      <NeuCard variant="raised" padding="lg" className="space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0F6B53] text-white text-xs font-bold">
          Design System ZeroMikro
        </span>
        <h1 className="text-2xl font-bold text-[#1F2D27]">
          Neumorphism & Aksesibilitas
        </h1>
        <p className="text-sm text-[#4F6158] leading-relaxed">
          Satu sumber cahaya dari kiri-atas, sudut membulat 16–24px, kontras teks
          minimal 4.5:1, target sentuh minimal 48px, serta indikator status non-bayangan
          agar nyaman untuk ibu-ibu dan lansia.
        </p>
      </NeuCard>

      {/* Token Warna */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">Token Warna</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { name: 'Latar (--bg)', hex: '#E3EAE5', text: '#1F2D27' },
            { name: 'Brand (--brand)', hex: '#0F6B53', text: '#FFFFFF' },
            { name: 'Leaf (--leaf)', hex: '#5B8552', text: '#FFFFFF' },
            { name: 'Accent (--accent)', hex: '#F2B33D', text: '#1F2D27' },
          ].map((c) => (
            <div
              key={c.name}
              className="rounded-2xl p-3 neu-raised-sm flex flex-col justify-between min-h-[84px]"
              style={{ backgroundColor: c.hex, color: c.text }}
            >
              <span className="text-xs font-bold">{c.name}</span>
              <code className="text-xs font-semibold opacity-90">{c.hex}</code>
            </div>
          ))}
        </div>
      </NeuCard>

      {/* NeuCard */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">1. NeuCard</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <NeuCard variant="raised" padding="md">
            <p className="font-bold text-sm">Raised (Timbul)</p>
            <p className="text-xs text-[#4F6158] mt-1">
              Untuk kartu utama dan panel informasi.
            </p>
          </NeuCard>
          <NeuCard variant="raised-sm" padding="md">
            <p className="font-bold text-sm">Raised Small</p>
            <p className="text-xs text-[#4F6158] mt-1">
              Untuk item daftar dan sub-kartu.
            </p>
          </NeuCard>
          <NeuCard variant="inset" padding="md">
            <p className="font-bold text-sm">Inset (Tertekan)</p>
            <p className="text-xs text-[#4F6158] mt-1">
              Untuk area progres, peta, dan wadah tertekan.
            </p>
          </NeuCard>
        </div>
      </NeuCard>

      {/* NeuButton */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">2. NeuButton (Min 48px)</h2>
        <div className="flex flex-wrap gap-3">
          <NeuButton variant="primary">
            <Camera className="w-5 h-5" aria-hidden="true" />
            <span>Kirim bukti hari ini</span>
          </NeuButton>
          <NeuButton variant="secondary">Batal / Kembali</NeuButton>
          <NeuButton variant="accent">Seri 5 hari</NeuButton>
          <NeuButton variant="danger">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            <span>Tolak Foto</span>
          </NeuButton>
          <NeuButton variant="primary" disabled>
            Nonaktif
          </NeuButton>
        </div>
      </NeuCard>

      {/* NeuInput */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">3. NeuInput (Inset)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <NeuInput
            label="Nama Keluarga"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            helperText="Contoh: Keluarga Pak Jawin"
            placeholder="Masukkan nama keluarga"
          />
          <NeuInput
            label="Alasan Penolakan (Contoh Error)"
            value={errorInput}
            onChange={(e) => setErrorInput(e.target.value)}
            placeholder="Wajib diisi jika menolak"
            error={
              errorInput.trim() === ''
                ? 'Alasan penolakan wajib diisi agar warga paham.'
                : undefined
            }
          />
        </div>
      </NeuCard>

      {/* NeuProgress */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">4. NeuProgress</h2>
        <NeuCard variant="inset" padding="md">
          <NeuProgress
            value={18}
            max={25}
            targetPercent={70}
            label="18 dari 25 KK di RT 03 sudah ikut minggu ini"
            sublabel="Target RT: 70% KK aktif tiap minggu"
          />
        </NeuCard>
      </NeuCard>

      {/* NeuToggle & NeuTabBar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <NeuCard variant="raised" className="space-y-4">
          <h2 className="text-lg font-bold text-[#1F2D27]">5. NeuToggle</h2>
          <NeuToggle
            checked={reminderEnabled}
            onChange={setReminderEnabled}
            label="Pengingat pagi WhatsApp"
            description="Kirim dorongan ringan tiap pukul 07.00 WIB"
          />
        </NeuCard>

        <NeuCard variant="raised" className="space-y-4">
          <h2 className="text-lg font-bold text-[#1F2D27]">6. NeuTabBar</h2>
          <NeuTabBar
            ariaLabel="Filter jenis pengamatan"
            activeId={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'semua', label: 'Semua' },
              {
                id: 'air_got',
                label: 'Air got',
                icon: <Droplets className="w-4 h-4" aria-hidden="true" />,
              },
              { id: 'air_hujan', label: 'Air hujan' },
            ]}
          />
          <p className="text-xs text-[#4F6158]">
            Tab aktif saat ini: <strong className="text-[#1F2D27]">{activeTab}</strong>
          </p>
        </NeuCard>
      </div>

      {/* NeuDayDot */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">
          7. NeuDayDot (Tantangan Mingguan Sen–Min)
        </h2>
        <div className="flex items-center justify-between gap-2 overflow-x-auto py-1">
          {DAY_SAMPLE.map((d) => (
            <NeuDayDot
              key={d.label}
              dayLabel={d.label}
              completed={d.completed}
              isToday={d.isToday}
            />
          ))}
        </div>
      </NeuCard>

      {/* NeuBadge */}
      <NeuCard variant="raised" className="space-y-4">
        <h2 className="text-lg font-bold text-[#1F2D27]">8. NeuBadge</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <NeuBadge
            title="Acara Bebas Plastik"
            subtitle="Diraih arisan RT 03"
            earned
            icon={<CheckCircle2 className="w-6 h-6" />}
          />
          <NeuBadge
            title="Zero Galon"
            subtitle="Syarat arisan minggu depan"
            earned={false}
            icon={<Award className="w-5 h-5" />}
          />
        </div>
      </NeuCard>
    </div>
  );
}
