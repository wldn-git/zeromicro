import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type NeuButtonVariant = 'primary' | 'secondary' | 'accent' | 'danger';

export interface NeuButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: NeuButtonVariant;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<NeuButtonVariant, string> = {
  primary:
    'bg-[#0F6B53] text-white shadow-[4px_4px_10px_#B5C2BA,-4px_-4px_10px_#FFFFFF] hover:bg-[#0C5A46] active:shadow-[inset_3px_3px_6px_rgba(0,0,0,0.28)]',
  secondary:
    'bg-[#E3EAE5] text-[#1F2D27] neu-raised-sm hover:bg-[#D7E1DB] active:neu-inset-sm',
  accent:
    'bg-[#F2B33D] text-[#1F2D27] shadow-[4px_4px_10px_#B5C2BA,-4px_-4px_10px_#FFFFFF] hover:bg-[#E5A42B] active:shadow-[inset_3px_3px_6px_rgba(31,45,39,0.22)]',
  danger:
    'bg-[#B42318] text-white shadow-[4px_4px_10px_#B5C2BA,-4px_-4px_10px_#FFFFFF] hover:bg-[#961D14] active:shadow-[inset_3px_3px_6px_rgba(0,0,0,0.28)]',
};

export function NeuButton({
  variant = 'primary',
  fullWidth = false,
  type = 'button',
  className = '',
  disabled,
  children,
  ...rest
}: NeuButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        'min-h-[48px] min-w-[48px] px-5 py-3 rounded-2xl font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-all duration-150 select-none',
        VARIANT_CLASSES[variant],
        disabled ? 'opacity-60 cursor-not-allowed pointer-events-none' : 'cursor-pointer',
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  );
}
