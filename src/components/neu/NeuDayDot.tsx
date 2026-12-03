import { Check } from 'lucide-react';

export interface NeuDayDotProps {
  dayLabel: string;
  completed: boolean;
  isToday?: boolean;
}

export function NeuDayDot({
  dayLabel,
  completed,
  isToday = false,
}: NeuDayDotProps) {
  const statusText = completed
    ? 'selesai'
    : isToday
      ? 'hari ini, belum selesai'
      : 'belum selesai';

  return (
    <div
      role="img"
      className="flex flex-col items-center gap-1.5"
      aria-label={`${dayLabel}: ${statusText}`}
    >
      <div
        className={[
          'w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all duration-150',
          completed
            ? 'bg-[#F2B33D] text-[#1F2D27] shadow-[inset_3px_3px_6px_rgba(31,45,39,0.22),inset_-2px_-2px_5px_rgba(255,255,255,0.45)] border-2 border-[#0F6B53]'
            : isToday
              ? 'neu-raised-sm text-[#0F6B53] border-2 border-[#0F6B53]'
              : 'neu-raised-sm text-[#4F6158] border border-transparent',
        ].join(' ')}
      >
        {completed ? (
          <Check className="w-5 h-5 stroke-[3]" aria-hidden="true" />
        ) : (
          <span className="w-2.5 h-2.5 rounded-full bg-current opacity-40" />
        )}
      </div>
      <span
        className={[
          'text-xs font-bold',
          completed || isToday ? 'text-[#1F2D27]' : 'text-[#4F6158]',
        ].join(' ')}
      >
        {dayLabel}
      </span>
    </div>
  );
}
