import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

interface DocPageProps {
  breadcrumb: string[];
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}

export function DocPage({ breadcrumb, title, intro, children }: DocPageProps) {
  return (
    <main className="min-w-0 flex-1 border-r border-surface-border bg-surface px-6 py-8 md:px-10 lg:px-12 xl:pr-12">
      <div className="mx-auto max-w-3xl">
        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-xs font-medium text-text-dim">
          {breadcrumb.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-2">
              {i < breadcrumb.length - 1 ? (
                <>
                  <a className="transition-colors hover:text-text-main" href="#">
                    {crumb}
                  </a>
                  <ChevronRight className="h-3 w-3" />
                </>
              ) : (
                <span className="font-semibold text-text-main">{crumb}</span>
              )}
            </span>
          ))}
        </div>

        {/* Page header */}
        <div className="mb-10">
          <h1 className="mb-4 text-3xl font-bold tracking-tight text-text-main">{title}</h1>
          {intro && <div className="text-base leading-relaxed text-text-dim">{intro}</div>}
        </div>

        {/* Content */}
        <div className="flex flex-col gap-10">{children}</div>

        <div className="h-12" />
      </div>
    </main>
  );
}
