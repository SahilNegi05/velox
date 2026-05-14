import type { ReactNode } from 'react';

export function DocText({ children }: { children: ReactNode }) {
  return <p className="text-base leading-relaxed text-text-dim">{children}</p>;
}

export function DocInlineCode({ children }: { children: ReactNode }) {
  return (
    <code className="rounded border border-surface-border bg-background-app px-1.5 py-0.5 font-mono text-[13px] text-text-main">
      {children}
    </code>
  );
}

export function DocLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="font-medium text-primary underline underline-offset-2 transition-colors hover:text-primary-hover"
    >
      {children}
    </a>
  );
}
