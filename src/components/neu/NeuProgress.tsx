export interface NeuProgressProps {
  value: number;
  max?: number;
  label?: string;
  sublabel?: string;
  targetPercent?: number;
  showPercent?: boolean;
}

export function NeuProgress({
  value,
  max = 100,
  label,
  sublabel,
  targetPercent,
  showPercent = true,
}: NeuProgressProps) {
  const safeMax = max > 0 ? max : 100;
  const percent = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));

  return (
    <div className="space-y-2 w-full">
      {(label || showPercent) && (
        <div className="flex items-center justify-between gap-2 text-sm">
          {label && (
            <span className="font-bold text-[#1F2D27]">{label}</span>
          )}
          {showPercent && (
            <span className="font-bold text-[#0F6B53] tabular-nums">
              {percent}%
            </span>
          )}
        </div>
      )}

      <div
        role="progressbar"
        aria-label={label ?? 'Progres'}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative h-5 w-full rounded-full neu-inset-sm p-1 overflow-hidden"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${percent}%`,
            background: 'linear-gradient(90deg, #0F6B53 0%, #5B8552 100%)',
          }}
        />
        {typeof targetPercent === 'number' &&
          targetPercent > 0 &&
          targetPercent < 100 && (
            <span
              aria-hidden="true"
              title={`Target ${targetPercent}%`}
              className="absolute top-0 bottom-0 w-0.5 bg-[#1F2D27]/70"
              style={{ left: `${targetPercent}%` }}
            />
          )}
      </div>

      {sublabel && <p className="text-xs font-medium text-[#4F6158]">{sublabel}</p>}
    </div>
  );
}
