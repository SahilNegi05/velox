import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../../lib/utils';

export type ButtonProps = {
  children: ReactNode;
  variant?: 'primary' | 'outline' | 'ghost' | 'gradient';
  size?: 'sm' | 'md' | 'lg';
  /** Shows spinner and disables the button */
  isLoading?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>;

const BASE =
  'inline-flex items-center justify-center font-bold rounded-lg gap-2 transition-all duration-200 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 ' +
  'focus-visible:ring-offset-background-app ' +
  'active:scale-[0.98] motion-reduce:active:scale-100 ' +
  'disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none';

const VARIANTS: Record<string, string> = {
  primary: 'bg-primary text-text-main hover:bg-primary-hover',
  outline: 'border border-surface-border bg-transparent text-text-main hover:bg-surface',
  ghost: 'text-primary hover:text-white',
  gradient: 'bg-primary text-text-main hover:bg-primary-hover',
};

const SIZES: Record<string, string> = {
  sm: 'h-10 px-6 text-sm',
  md: 'h-12 px-8 text-sm',
  lg: 'h-14 px-10 text-base',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    className = '',
    isLoading = false,
    disabled,
    type = 'button',
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || isLoading}
      className={cn(BASE, VARIANTS[variant], SIZES[size], className)}
      {...rest}
    >
      {isLoading ? (
        <Loader2 className="h-[1.1em] w-[1.1em] shrink-0 animate-spin" aria-hidden />
      ) : (
        children
      )}
    </button>
  );
});
