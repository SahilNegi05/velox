import { Check, Copy } from 'lucide-react';
import { useCallback, useState } from 'react';
import { cn } from '../../lib/utils';

type CopyButtonProps = {
  /** Static string to copy (preferred when known at render time). */
  text?: string;
  /** Resolve text at click time (e.g. from a DOM ref). */
  getText?: () => string;
  /** Tooltip when idle */
  label?: string;
  /** Tooltip right after success */
  copiedLabel?: string;
  className?: string;
  iconClassName?: string;
  size?: 'sm' | 'md';
  side?: 'top' | 'right' | 'bottom' | 'left';
  disabled?: boolean;
};

export function CopyButton({
  text,
  getText,
  label = 'Copy to clipboard',
  copiedLabel = 'Copied!',
  className,
  iconClassName,
  size = 'sm',
  // side is accepted for API compatibility but not used in this component
  side: _side = 'top',
  disabled = false,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handle = useCallback(
    async (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const payload = (getText?.() ?? text ?? '').trim();
      if (!payload) return;
      try {
        await navigator.clipboard.writeText(payload);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setCopied(false);
      }
    },
    [getText, text]
  );

  const iconSize = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const pad = size === 'sm' ? 'p-1.5' : 'p-2';

  return (
    <button
      type="button"
      onClick={handle}
      disabled={disabled}
      aria-label={copied ? copiedLabel : label}
      className={cn(
        pad,
        'rounded-md border border-transparent text-text-dim transition-all duration-200',
        'hover:border-surface-border hover:bg-surface hover:text-text-main',
        'active:scale-95 motion-reduce:active:scale-100',
        'focus-visible:ring-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background-app',
        copied && 'border-primary/30 bg-primary/10 text-primary',
        className
      )}
    >
      {copied ? (
        <Check className={cn(iconSize, 'text-green-500', iconClassName)} strokeWidth={2.5} />
      ) : (
        <Copy className={cn(iconSize, iconClassName)} />
      )}
    </button>
  );
}
