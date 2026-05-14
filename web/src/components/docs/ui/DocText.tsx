import { ReactNode } from 'react';

export function DocText({ children }: { children: ReactNode }) {
  return <p className="text-text-dim text-base leading-relaxed">{children}</p>;
}

export function DocInlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="text-text-main bg-background-app border border-surface-border rounded px-1.5 py-0.5 text-[13px] font-mono">
      {children}
    </code>
  );
}

export function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="text-primary hover:text-primary-hover font-medium underline underline-offset-2 transition-colors">
      {children}
    </a>
  );
}
