import {
  CheckSquare,
  Users,
  Award,
  Droplets,
  LayoutDashboard,
  Map,
  QrCode,
  Leaf,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import type { UserRole } from '../../stores/useAuthStore';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const KADER_NAV: NavItem[] = [
  { to: '/kader', label: 'Verifikasi Foto', icon: CheckSquare, end: true },
  { to: '/kader/kk', label: 'Daftar KK', icon: Users },
  { to: '/kader/arisan', label: 'Checklist Arisan', icon: Award },
  { to: '/kader/sampel', label: 'Sampel Air Got', icon: Droplets },
  { to: '/pasang', label: 'Pasang Aplikasi', icon: QrCode },
];

const KOORDINATOR_NAV: NavItem[] = [
  { to: '/koordinator', label: 'Dasbor & Tren', icon: LayoutDashboard, end: true },
  { to: '/koordinator/peta', label: 'Peta Temuan', icon: Map },
  { to: '/pasang', label: 'Pasang Aplikasi', icon: QrCode },
];

interface DesktopSidebarProps {
  role: Extract<UserRole, 'kader' | 'koordinator'>;
  rt: string;
  rw: string;
}

export function DesktopSidebar({ role, rt, rw }: DesktopSidebarProps) {
  const items = role === 'kader' ? KADER_NAV : KOORDINATOR_NAV;
  const roleLabel =
    role === 'kader' ? `Kader · ${rt}` : `Koordinator · ${rw} (Baca Saja)`;

  return (
    <aside
      aria-label="Navigasi samping"
      className="w-full md:w-72 md:min-h-screen shrink-0 bg-[#E3EAE5] md:shadow-[8px_0_16px_#B5C2BA] border-b md:border-b-0 md:border-r border-[#B5C2BA]/60 p-4 flex flex-col gap-4 z-20"
    >
      <div className="flex items-center gap-3 px-3 py-3 rounded-2xl neu-raised-sm">
        <div className="w-11 h-11 rounded-xl bg-[#0F6B53] flex items-center justify-center shrink-0">
          <Leaf className="w-6 h-6 text-[#F2B33D]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="font-extrabold text-base text-[#1F2D27] leading-tight">
            ZeroMikro
          </p>
          <p className="text-xs font-bold text-[#0F6B53] truncate">
            {roleLabel}
          </p>
        </div>
      </div>

      <nav className="flex md:flex-col gap-2 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                'min-h-[48px] flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold whitespace-nowrap transition-all duration-150',
                isActive
                  ? 'neu-inset-sm bg-[#D7E1DB] text-[#0F6B53] border-l-4 border-[#0F6B53]'
                  : 'neu-raised-sm text-[#1F2D27] hover:bg-[#D7E1DB]/60 border-l-4 border-transparent',
              ].join(' ')
            }
          >
            <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="hidden md:block mt-auto rounded-2xl neu-inset-sm p-3.5 text-xs text-[#4F6158] leading-relaxed">
        {role === 'kader'
          ? `Akses terbatas: Anda hanya melihat dan memverifikasi data warga ${rt}.`
          : 'Mode Koordinator bersifat baca-saja (read-only) untuk pemantauan & musyawarah desa.'}
      </div>
    </aside>
  );
}
