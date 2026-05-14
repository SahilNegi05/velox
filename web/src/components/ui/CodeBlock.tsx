import { useRef, type ReactNode } from 'react';
import { CopyButton } from './CopyButton';

interface Props {
  filename?: string;
  children: ReactNode;
  variant?: 'terminal' | 'file';
  /** When set, copy this exact string instead of scraping inner text from the block. */
  copyText?: string;
}

export function CodeBlock({ filename, children, variant = 'file', copyText }: Props) {
  const innerRef = useRef<HTMLDivElement>(null);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-dark shadow-lg">
      <div className="bg-surface/5 flex items-center justify-between border-b border-white/10 px-4 py-3">
        <span className="font-mono text-xs font-bold uppercase tracking-wider text-white/50">
          {filename ?? (variant === 'terminal' ? 'Terminal' : 'main.go')}
        </span>
        <CopyButton
          text={copyText}
          getText={copyText ? undefined : () => innerRef.current?.innerText ?? ''}
          label="Copy snippet"
          copiedLabel="Copied!"
          side="left"
          className="border-white/10 bg-white/5 text-white/60 hover:border-white/20 hover:bg-white/10 hover:text-white"
          iconClassName="text-current"
        />
      </div>
      <div ref={innerRef} className="overflow-x-auto p-4 text-white/90">
        {children}
      </div>
    </div>
  );
}
