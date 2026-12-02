import { Check } from 'lucide-react';
import { useId } from 'react';

export interface NeuToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function NeuToggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: NeuToggleProps) {
  const labelId = useId();

  return (
    <div className="flex items-center justify-between gap-4 min-h-[48px] py-1">
      <div className="min-w-0">
        <span id={labelId} className="block text-sm font-bold text-[#1F2D27]">
          {label}
        </span>
        {description && (
          <span className="block text-xs text-[#4F6158]">{description}</span>
        )}
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          'relative shrink-0 w-16 h-12 p-1.5 rounded-full flex items-center transition-colors duration-150',
          checked
            ? 'bg-[#0F6B53] shadow-[inset_3px_3px_6px_rgba(0,0,0,0.28)]'
            : 'neu-inset-sm border border-[#B5C2BA]',
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer',
        ].join(' ')}
      >
        <span
          className={[
            'w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-150 shadow-[2px_2px_5px_rgba(31,45,39,0.25)]',
            checked
              ? 'translate-x-4 bg-white text-[#0F6B53]'
              : 'translate-x-0 bg-[#E3EAE5] text-[#4F6158] border border-[#B5C2BA]',
          ].join(' ')}
        >
          {checked && <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />}
        </span>
      </button>
    </div>
  );
}
