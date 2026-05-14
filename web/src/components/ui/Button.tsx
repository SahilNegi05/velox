import { type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface Props {
  children: ReactNode;
  variant?: 'primary' | 'outline' | 'ghost' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
}

const BASE = 'inline-flex items-center justify-center font-bold rounded-lg transition-all duration-200 focus:outline-none';

const VARIANTS: Record<string, string> = {
  primary:
    'bg-primary text-text-main hover:bg-primary-hover',
  outline:
    'border border-surface-border bg-transparent text-text-main hover:bg-surface',
  ghost:
    'text-primary hover:text-white',
  gradient:
    'bg-primary text-text-main hover:bg-primary-hover',
};

const SIZES: Record<string, string> = {
  sm: 'h-10 px-6 text-sm',
  md: 'h-12 px-8 text-sm',
  lg: 'h-14 px-10 text-base',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  onClick,
  type = 'button',
}: Props) {
  return (
    <button
      type={type}
      onClick={onClick}
      className={cn(BASE, VARIANTS[variant], SIZES[size], 'gap-2', className)}
    >
      {children}
    </button>
  );
}
