import { QrCode, Leaf, LogOut } from 'lucide-react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/useAuthStore';
import { WargaBottomNav } from './WargaBottomNav';
import { DesktopSidebar } from './DesktopSidebar';
import { OfflineBanner, SyncStatusBadge } from './OfflineBanner';

export function AppShell() {
  const { role, rt, rw, authenticated, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/masuk', { replace: true });
  };

  // Jika pengguna membuka halaman publik (seperti /pasang) sebelum masuk
  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#E3EAE5] text-[#1F2D27]">
        <header className="sticky top-0 z-30 bg-[#E3EAE5]/95 backdrop-blur border-b border-[#B5C2BA]/50">
          <div className="max-w-lg mx-auto px-4 py-2.5 flex items-center justify-between gap-2">
            <Link
              to="/masuk"
              className="min-h-[48px] inline-flex items-center gap-2 font-bold text-[#0F6B53]"
            >
              <Leaf className="w-5 h-5" aria-hidden="true" />
              <span>ZeroMikro</span>
            </Link>

            <Link
              to="/masuk"
              className="min-h-[48px] inline-flex items-center px-4 rounded-xl bg-[#0F6B53] text-white text-sm font-bold"
            >
              Masuk
            </Link>
          </div>
        </header>

        <main className="max-w-lg mx-auto px-4 py-5">
          <Outlet />
        </main>
      </div>
    );
  }

  const logoutButton = (
    <button
      type="button"
      onClick={handleLogout}
      aria-label="Keluar"
      className="min-h-[48px] min-w-[48px] px-3.5 rounded-xl bg-[#E3EAE5] border border-[#B5C2BA] text-[#1F2D27] text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#D7E1DB]"
    >
      <LogOut className="w-4 h-4" aria-hidden="true" />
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
              className="min-h-[48px] inline-flex items-center gap-2 font-extrabold text-[#0F6B53]"
            >
              <Leaf className="w-5 h-5" aria-hidden="true" />
              <span>ZeroMikro</span>
            </Link>

            <div className="flex items-center gap-2">
              <SyncStatusBadge />
              <Link
                to="/pasang"
                aria-label="Pasang Aplikasi"
                className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-[#E3EAE5] text-[#0F6B53] text-xs font-bold border border-[#B5C2BA] hover:bg-[#D7E1DB]"
              >
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Pasang</span>
              </Link>
              {logoutButton}
            </div>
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
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-[#1F2D27]">
              {role === 'kader'
                ? `Dasbor Kader ${rt} · ${rw}`
                : `Dasbor Koordinator ${rw}`}
            </span>
            <SyncStatusBadge />
          </div>
          {logoutButton}
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto">
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
    </div>
  );
}
