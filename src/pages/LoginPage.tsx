import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Home,
  KeyRound,
  Leaf,
  LogIn,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { NeuButton, NeuCard, NeuInput } from '../components/neu';
import { getDataRepos, getDataSource } from '../data';
import {
  getDefaultPathForRole,
  useAuthStore,
  type UserRole,
} from '../stores/useAuthStore';

const ROLE_CARDS: {
  role: UserRole;
  title: string;
  identity: string;
  description: string;
  cta: string;
  icon: typeof Home;
}[] = [
  {
    role: 'warga',
    title: 'Warga RT',
    identity: 'Keluarga Pak Jawin · RT 03 / RW 05',
    description:
      'Catat aksi kurangi plastik harian dengan bukti foto, jaga seri keluarga, dan pantau progres RT.',
    cta: 'Masuk sebagai Warga',
    icon: Home,
  },
  {
    role: 'kader',
    title: 'Kader RT',
    identity: 'Ibu Sari · Kader RT 03',
    description:
      'Verifikasi bukti foto warga, pantau daftar KK aktif, pandu checklist arisan Minggu, dan catat sampel air got.',
    cta: 'Masuk sebagai Kader RT',
    icon: ShieldCheck,
  },
  {
    role: 'koordinator',
    title: 'Koordinator Desa / RW',
    identity: 'Pendamping & Perangkat Desa · RW 05',
    description:
      'Pantau capaian lintas RT, peta temuan mikroplastik gabungan, dan unduh Ringkasan Musyawarah Desa (PDF).',
    cta: 'Masuk sebagai Koordinator',
    icon: BarChart3,
  },
];

export function LoginPage() {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enterAsRole = useAuthStore((s) => s.enterAsRole);
  const loginWithUser = useAuthStore((s) => s.loginWithUser);
  const navigate = useNavigate();

  const isSheetsMode = getDataSource() === 'sheets';

  const handleRoleEnter = (role: UserRole) => {
    enterAsRole(role);
    navigate(getDefaultPathForRole(role), { replace: true });
  };

  const handleTokenSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = token.trim();
    if (!cleaned) {
      setError('Masukkan kode akses Anda terlebih dahulu.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const repos = getDataRepos();
      const user = await repos.users.whoami(cleaned);
      if (!user) {
        setError('Kode akses tidak dikenali. Periksa kembali kode dari Kader RT.');
        return;
      }

      let householdName: string | undefined;
      if (user.household_id) {
        try {
          const hh = await repos.households.getById(user.household_id);
          householdName = hh?.nama_keluarga;
        } catch {
          // Gunakan fallback nama user
        }
      }

      loginWithUser(user, cleaned, householdName);
      navigate(getDefaultPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memverifikasi kode akses.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#E3EAE5] text-[#1F2D27] flex flex-col justify-between px-4 py-8 sm:py-12">
      <div className="max-w-4xl w-full mx-auto space-y-8">
        {/* Hero ZeroMikro */}
        <NeuCard variant="raised" padding="lg" className="text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-[#0F6B53] flex items-center justify-center shadow-[4px_4px_10px_#B5C2BA,-4px_-4px_10px_#FFFFFF]">
            <Leaf className="w-9 h-9 text-[#F2B33D]" aria-hidden="true" />
          </div>

          <div className="space-y-2 max-w-2xl mx-auto">
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#0F6B53]">
              Gerakan Tingkat RT · RW 05
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1F2D27] tracking-tight">
              ZeroMikro
            </h1>
            <p className="text-base sm:text-lg font-bold text-[#0F6B53]">
              “Kurangi 1 Plastik, Lindungi Generasi dari Mikroplastik”
            </p>
            <p className="text-sm text-[#4F6158] leading-relaxed">
              Platform pemberdayaan warga untuk mencatat aksi pengurangan
              plastik sekali pakai, memantau temuan mikroplastik lingkungan, dan
              menyiapkan data musyawarah desa.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-xs font-bold text-[#1F2D27]">
            {['Dorongan Harian', 'Aksi Nyata', 'Pantau Lingkungan', 'Advokasi Desa'].map(
              (step) => (
                <span
                  key={step}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full neu-inset-sm text-[#0F6B53]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  {step}
                </span>
              )
            )}
          </div>
        </NeuCard>

        {/* Pintu Masuk: Pilih Peran atau Kode Akses */}
        {isSheetsMode ? (
          <NeuCard
            variant="raised"
            padding="lg"
            className="max-w-md mx-auto space-y-5"
          >
            <div className="space-y-1 text-center">
              <h2 className="text-xl font-extrabold text-[#1F2D27]">
                Masuk dengan Kode Akses
              </h2>
              <p className="text-xs sm:text-sm text-[#4F6158]">
                Masukkan kode akses keluarga, Kader RT, atau Koordinator yang
                diberikan saat pertemuan RT.
              </p>
            </div>

            <form onSubmit={handleTokenSubmit} className="space-y-4">
              <NeuInput
                label="Kode Akses"
                type="password"
                autoComplete="current-password"
                value={token}
                onChange={(e) => {
                  setToken(e.target.value);
                  setError(null);
                }}
                placeholder="Masukkan kode akses Anda"
                error={error ?? undefined}
              />

              <NeuButton
                type="submit"
                variant="primary"
                fullWidth
                disabled={loading}
              >
                {loading ? (
                  <KeyRound
                    className="w-5 h-5 animate-pulse"
                    aria-hidden="true"
                  />
                ) : (
                  <LogIn className="w-5 h-5" aria-hidden="true" />
                )}
                <span>{loading ? 'Memeriksa kode...' : 'Masuk'}</span>
              </NeuButton>
            </form>
          </NeuCard>
        ) : (
          <section aria-labelledby="pilih-peran-heading" className="space-y-4">
            <div className="text-center space-y-1">
              <h2
                id="pilih-peran-heading"
                className="text-xl font-extrabold text-[#1F2D27]"
              >
                Pilih Peran untuk Masuk
              </h2>
              <p className="text-sm text-[#4F6158]">
                Masuk sesuai peran Anda di lingkungan RW 05.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {ROLE_CARDS.map(
                ({ role, title, identity, description, cta, icon: Icon }) => (
                  <NeuCard
                    key={role}
                    variant="raised"
                    padding="md"
                    className="flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="w-12 h-12 rounded-2xl neu-inset-sm flex items-center justify-center text-[#0F6B53]">
                        <Icon className="w-6 h-6" aria-hidden="true" />
                      </div>

                      <div>
                        <h3 className="text-lg font-extrabold text-[#1F2D27]">
                          {title}
                        </h3>
                        <p className="text-xs font-bold text-[#0F6B53] mt-0.5">
                          {identity}
                        </p>
                      </div>

                      <p className="text-sm text-[#4F6158] leading-relaxed">
                        {description}
                      </p>
                    </div>

                    <NeuButton
                      variant={role === 'warga' ? 'primary' : 'secondary'}
                      fullWidth
                      onClick={() => handleRoleEnter(role)}
                    >
                      <span>{cta}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </NeuButton>
                  </NeuCard>
                )
              )}
            </div>
          </section>
        )}

        {/* Akses Cepat Pasang Aplikasi (QR) */}
        <div className="flex justify-center pt-2">
          <Link
            to="/pasang"
            className="min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-2xl neu-raised-sm text-sm font-bold text-[#0F6B53] hover:bg-[#D7E1DB]"
          >
            <QrCode className="w-5 h-5" aria-hidden="true" />
            <span>Pasang Aplikasi ZeroMikro di HP (QR Code)</span>
          </Link>
        </div>
      </div>

      <footer className="max-w-4xl w-full mx-auto text-center text-xs text-[#4F6158] pt-8">
        ZeroMikro · Aplikasi Web Progresif (PWA) Siap Offline untuk Warga RT
      </footer>
    </div>
  );
}
