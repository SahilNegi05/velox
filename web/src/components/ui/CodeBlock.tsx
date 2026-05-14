import { Copy } from 'lucide-react';
import { type ReactNode } from 'react';

interface Props {
  filename?: string;
  children: ReactNode;
  variant?: 'terminal' | 'file';
}

export function CodeBlock({ filename, children, variant = 'file' }: Props) {
  const handleCopy = () => {
    const text = typeof children === 'string' ? children : '';
    navigator.clipboard.writeText(text).catch(() => {});
  };

  return (
    <div className="rounded-2xl bg-dark overflow-hidden shadow-lg border border-white/10">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-surface/5">
        <span className="text-xs font-mono font-bold text-white/50 tracking-wider uppercase">
          {filename ?? (variant === 'terminal' ? 'Terminal' : 'main.go')}
        </span>
        <button
          onClick={handleCopy}
          className="text-white/50 hover:text-white transition-colors"
          aria-label="Copy code"
        >
          <Copy className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 overflow-x-auto text-white/90">
        {children}
      </div>
    </div>
  );
}
