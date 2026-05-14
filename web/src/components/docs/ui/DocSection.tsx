import type { ReactNode } from 'react';

interface DocSectionProps {
  id: string;
  title: string;
  step?: number;
  children: ReactNode;
}

export function DocSection({ id, title, step, children }: DocSectionProps) {
  return (
    <section className="scroll-mt-24" id={id}>
      <div className="mb-4 flex items-center gap-3">
        {step && (
          <div className="bg-primary/10 flex size-6 items-center justify-center rounded text-xs font-bold text-primary">
            {step}
          </div>
        )}
        <h2 className="text-xl font-semibold text-text-main">{title}</h2>
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}
