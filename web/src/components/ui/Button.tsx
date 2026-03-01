import { type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  variant?: 'primary' | 'outline' | 'ghost' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
}

const BASE = 'inline-flex items-center justify-center font-bold rounded-lg transition-all duration-300 focus:outline-none';

const VARIANTS: Record<string, string> = {
  primary:
    'bg-primary text-white shadow-[0_0_20px_rgba(0,243,255,0.25)] hover:shadow-[0_0_40px_rgba(0,243,255,0.5)] hover:bg-primary-dark hover:-translate-y-0.5',
  outline:
    'border border-border-dark bg-surface-dark/80 backdrop-blur-md text-slate-200 hover:bg-white/5 hover:border-slate-600',
  ghost:
    'text-primary hover:text-white',
  gradient:
    'bg-cyan-amethyst text-black shadow-[0_0_20px_rgba(0,243,255,0.3)] hover:shadow-[0_0_30px_rgba(0,243,255,0.6)] hover:opacity-90 hover:-translate-y-0.5',
};

const SIZES: Record<string, string> = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-sm',
  lg: 'h-12 px-8 text-base',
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
      className={`${BASE} ${VARIANTS[variant]} ${SIZES[size]} gap-2 ${className}`}
    >
      {children}
    </button>
  );
}
