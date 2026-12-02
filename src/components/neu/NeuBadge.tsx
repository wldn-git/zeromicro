import type { ReactNode } from 'react';
import { Award, Lock } from 'lucide-react';

export interface NeuBadgeProps {
  title: string;
  subtitle?: string;
  earned?: boolean;
  icon?: ReactNode;
}

export function NeuBadge({
  title,
  subtitle,
  earned = false,
  icon,
}: NeuBadgeProps) {
  return (
    <div
      className={[
        'rounded-2xl p-3.5 flex items-center gap-3.5 transition-all duration-150',
        earned
          ? 'neu-raised-sm border border-[#0F6B53]/35'
          : 'neu-inset-sm opacity-85 border border-transparent',
      ].join(' ')}
    >
      <div
        className={[
          'w-12 h-12 rounded-full shrink-0 flex items-center justify-center',
          earned
            ? 'bg-[#F2B33D] text-[#1F2D27] shadow-[3px_3px_6px_#B5C2BA,-3px_-3px_6px_#FFFFFF]'
            : 'bg-[#D7E1DB] text-[#4F6158]',
        ].join(' ')}
        aria-hidden="true"
      >
        {icon ??
          (earned ? (
            <Award className="w-6 h-6" />
          ) : (
            <Lock className="w-5 h-5" />
          ))}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-sm font-bold text-[#1F2D27] truncate">{title}</p>
          <span
            className={[
              'text-[11px] font-bold px-2 py-0.5 rounded-full',
              earned
                ? 'bg-[#0F6B53] text-white'
                : 'bg-[#D7E1DB] text-[#4F6158]',
            ].join(' ')}
          >
            {earned ? 'Diraih' : 'Belum diraih'}
          </span>
        </div>
        {subtitle && (
          <p className="text-xs text-[#4F6158] mt-0.5 truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
