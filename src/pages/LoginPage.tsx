import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Leaf, LogIn } from 'lucide-react';
import { NeuButton, NeuCard, NeuInput } from '../components/neu';
import { getDataRepos } from '../data';
import { getDefaultPathForRole, useAuthStore } from '../stores/useAuthStore';

export function LoginPage() {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loginWithUser = useAuthStore((s) => s.loginWithUser);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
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
    <div className="min-h-screen bg-[#E3EAE5] text-[#1F2D27] flex items-center justify-center p-4">
      <NeuCard variant="raised" padding="lg" className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#0F6B53] flex items-center justify-center shadow-sm">
            <Leaf className="w-8 h-8 text-[#F2B33D]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1F2D27]">
            Masuk ke ZeroMikro
          </h1>
          <p className="text-sm text-[#4F6158]">
            Masukkan kode akses keluarga, Kader RT, atau Koordinator yang
            diberikan saat pertemuan RT.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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

          <NeuButton type="submit" variant="primary" fullWidth disabled={loading}>
            {loading ? (
              <KeyRound className="w-5 h-5 animate-pulse" aria-hidden="true" />
            ) : (
              <LogIn className="w-5 h-5" aria-hidden="true" />
            )}
            <span>{loading ? 'Memeriksa kode...' : 'Masuk'}</span>
          </NeuButton>
        </form>
      </NeuCard>
    </div>
  );
}
