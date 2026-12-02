import type { HTMLAttributes, ReactNode } from 'react';

export type NeuCardVariant = 'raised' | 'raised-sm' | 'inset';

export interface NeuCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: NeuCardVariant;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const VARIANT_CLASSES: Record<NeuCardVariant, string> = {
  raised: 'neu-raised rounded-3xl',
  'raised-sm': 'neu-raised-sm rounded-2xl',
  inset: 'neu-inset rounded-2xl',
};

const PADDING_CLASSES = {
  none: '',
  sm: 'p-3',
  md: 'p-5',
  lg: 'p-6',
};

export function NeuCard({
  variant = 'raised',
  padding = 'md',
  className = '',
  children,
  ...rest
}: NeuCardProps) {
  return (
    <div
      className={`${VARIANT_CLASSES[variant]} ${PADDING_CLASSES[padding]} text-[#1F2D27] ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
