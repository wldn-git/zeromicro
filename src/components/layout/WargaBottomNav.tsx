import { Home, Camera, Search, BarChart3 } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const WARGA_NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: Home, end: true },
  { to: '/bukti', label: 'Bukti', icon: Camera, end: false },
  { to: '/amati', label: 'Amati', icon: Search, end: false },
  { to: '/peringkat', label: 'Peringkat', icon: BarChart3, end: false },
];

export function WargaBottomNav() {
  return (
    <nav
      aria-label="Navigasi utama warga"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#E3EAE5]/95 backdrop-blur border-t border-[#B5C2BA]/60 shadow-[0_-4px_12px_rgba(31,45,39,0.08)]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 gap-1 px-2 py-1.5">
        {WARGA_NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [
                'min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-xs font-semibold transition-colors',
                isActive
                  ? 'bg-[#0F6B53] text-white shadow-sm'
                  : 'text-[#4F6158] hover:text-[#1F2D27] hover:bg-[#D7E1DB]',
              ].join(' ')
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
