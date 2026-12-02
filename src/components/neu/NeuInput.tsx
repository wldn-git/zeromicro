import { useId, type InputHTMLAttributes } from 'react';

export interface NeuInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string;
}

export function NeuInput({
  label,
  helperText,
  error,
  id,
  className = '',
  ...rest
}: NeuInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;

  return (
    <div className="space-y-1.5 w-full">
      <label
        htmlFor={inputId}
        className="block text-sm font-bold text-[#1F2D27]"
      >
        {label}
      </label>

      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? errorId : helperText ? helperId : undefined
        }
        className={[
          'w-full min-h-[48px] px-4 py-3 rounded-2xl neu-inset-sm text-base text-[#1F2D27] placeholder:text-[#4F6158] border transition-colors duration-150',
          error
            ? 'border-[#B42318]'
            : 'border-transparent focus:border-[#0F6B53]',
          className,
        ].join(' ')}
        {...rest}
      />

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-semibold text-[#B42318]">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-xs text-[#4F6158]">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
