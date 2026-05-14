import { ReactNode } from 'react';

interface DocSectionProps {
  id: string;
  title: string;
  step?: number;
  children: ReactNode;
}

export function DocSection({ id, title, step, children }: DocSectionProps) {
  return (
    <section className="scroll-mt-24" id={id}>
      <div className="flex items-center gap-3 mb-4">
        {step && (
          <div className="flex items-center justify-center size-6 rounded bg-primary/10 text-primary font-bold text-xs">
            {step}
          </div>
        )}
        <h2 className="text-xl font-semibold text-text-main">{title}</h2>
      </div>
      <div className="flex flex-col gap-4">
        {children}
      </div>
    </section>
  );
}
