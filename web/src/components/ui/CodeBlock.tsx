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
    <div className="rounded-xl border border-border-dark bg-background-dark overflow-hidden shadow-lg">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border-dark bg-surface-dark">
        <span className="text-xs font-mono text-text-muted">
          {filename ?? (variant === 'terminal' ? 'Terminal' : 'main.go')}
        </span>
        <button
          onClick={handleCopy}
          className="text-text-muted hover:text-white transition-colors"
          aria-label="Copy code"
        >
          <Copy className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 overflow-x-auto bg-[#0b1221]">
        {children}
      </div>
    </div>
  );
}
