import { useState } from 'react';
import { QrCode, Leaf, RotateCcw, LogOut } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { getDataSource, resetDemoData } from '../../data';
import {
  getDefaultPathForRole,
  useAuthStore,
  type UserRole,
} from '../../stores/useAuthStore';
import { WargaBottomNav } from './WargaBottomNav';
import { DesktopSidebar } from './DesktopSidebar';
import { OfflineBanner, SyncStatusBadge } from './OfflineBanner';

export function AppShell() {
  const { role, rt, rw, switchRole, logout } = useAuthStore();
  const navigate = useNavigate();
  const [resetting, setResetting] = useState(false);
  const isMockMode = getDataSource() === 'mock';

  const handleRoleChange = (nextRole: UserRole) => {
    switchRole(nextRole);
    navigate(getDefaultPathForRole(nextRole));
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      window.location.reload();
    } finally {
      setResetting(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/masuk', { replace: true });
  };

  const roleSwitcher = isMockMode ? (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Pilih peran demo"
        className="inline-flex items-center gap-1 rounded-xl bg-[#D7E1DB] p-1"
      >
        {(['warga', 'kader', 'koordinator'] as const).map((r) => {
          const active = role === r;
          const label =
            r === 'warga' ? 'Warga' : r === 'kader' ? 'Kader' : 'Koordinator';
          return (
            <button
              key={r}
              type="button"
              onClick={() => handleRoleChange(r)}
              aria-pressed={active}
              className={[
                'min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-colors',
                active
                  ? 'bg-[#0F6B53] text-white shadow-sm'
                  : 'text-[#1F2D27] hover:bg-[#E3EAE5]',
              ].join(' ')}
            >
              {label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => void handleResetDemo()}
        disabled={resetting}
        title="Reset data contoh ke kondisi awal"
        className="min-h-[40px] px-2.5 rounded-xl bg-[#E3EAE5] border border-[#B5C2BA] text-[#1F2D27] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#D7E1DB]"
      >
        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Reset</span>
      </button>
    </div>
  ) : (
    <button
      type="button"
      onClick={handleLogout}
      className="min-h-[40px] px-3 rounded-xl bg-[#E3EAE5] border border-[#B5C2BA] text-[#1F2D27] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#D7E1DB]"
    >
      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Keluar</span>
    </button>
  );

  if (role === 'warga') {
    return (
      <div className="min-h-screen bg-[#E3EAE5] text-[#1F2D27] pb-24">
        <header className="sticky top-0 z-30 bg-[#E3EAE5]/95 backdrop-blur border-b border-[#B5C2BA]/50">
          <div className="max-w-lg mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
            <Link
              to="/"
              className="min-h-[48px] inline-flex items-center gap-2 font-bold text-[#0F6B53]"
            >
              <Leaf className="w-5 h-5" aria-hidden="true" />
              <span>ZeroMikro</span>
            </Link>

            <div className="flex items-center gap-2">
              <SyncStatusBadge />
              {isMockMode && (
                <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#D7E1DB] text-[#1F2D27]">
                  Data contoh
                </span>
              )}
              <Link
                to="/pasang"
                aria-label="Pasang Aplikasi"
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#E3EAE5] text-[#0F6B53] text-xs font-semibold border border-[#B5C2BA] hover:bg-[#D7E1DB]"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span>Pasang</span>
              </Link>
            </div>
          </div>
          <div className="max-w-lg mx-auto px-4 pb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#4F6158]">
              {isMockMode ? 'Mode tampilan:' : 'Akun aktif:'}
            </span>
            {roleSwitcher}
          </div>
        </header>

        <main className="max-w-lg mx-auto px-4 py-4">
          <OfflineBanner />
          <Outlet />
        </main>

        <WargaBottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#E3EAE5] text-[#1F2D27] flex flex-col md:flex-row">
      <DesktopSidebar role={role} rt={rt} rw={rw} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-[#E3EAE5] border-b border-[#B5C2BA]/60 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-[#4F6158]">
              {role === 'kader'
                ? `Dasbor Kader ${rt} · ${rw}`
                : `Dasbor Koordinator ${rw}`}
            </span>
            <SyncStatusBadge />
            {isMockMode && (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-[#D7E1DB] text-[#1F2D27]">
                Data contoh
              </span>
            )}
          </div>
          {roleSwitcher}
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
