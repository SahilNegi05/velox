import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/utils';

type IconButtonProps = {
  label: string;
  children: ReactNode;
  variant?: 'default' | 'danger' | 'ghost';
  side?: 'top' | 'right' | 'bottom' | 'left';
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

export function IconButton({
  label,
  children,
  variant = 'default',
  side = 'top',
  className,
  type = 'button',
  disabled,
  ...rest
}: IconButtonProps) {
  const btn = (
    <button
      type={type}
      disabled={disabled}
      aria-label={label}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-md border p-1.5 text-sm transition-all duration-200',
        'active:scale-95 motion-reduce:active:scale-100',
        'focus-visible:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background-app',
        'disabled:pointer-events-none disabled:opacity-40',
        variant === 'default' &&
          'hover:border-primary/30 border-surface-border bg-surface text-text-dim shadow-sm hover:text-primary',
        variant === 'danger' &&
          'border-surface-border bg-surface text-text-dim hover:border-red-500/40 hover:bg-red-500 hover:text-white',
        variant === 'ghost' &&
          'border-transparent bg-transparent text-text-dim hover:bg-surface hover:text-text-main',
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );

  return btn;
}
