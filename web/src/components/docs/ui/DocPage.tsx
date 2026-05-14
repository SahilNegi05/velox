import { ChevronRight } from 'lucide-react';
import { ReactNode } from 'react';

interface DocPageProps {
  breadcrumb: string[];
  title: string;
  intro?: ReactNode;
  children: ReactNode;
}

export function DocPage({ breadcrumb, title, intro, children }: DocPageProps) {
  return (
    <main className="flex-1 min-w-0 py-8 px-6 md:px-10 lg:px-12 xl:pr-12 bg-surface border-r border-surface-border">
      <div className="max-w-3xl mx-auto">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-text-dim mb-6 font-medium">
          {breadcrumb.map((crumb, i) => (
            <span key={crumb} className="flex items-center gap-2">
              {i < breadcrumb.length - 1 ? (
                <>
                  <a className="hover:text-text-main transition-colors" href="#">{crumb}</a>
                  <ChevronRight className="w-3 h-3" />
                </>
              ) : (
                <span className="text-text-main font-semibold">{crumb}</span>
              )}
            </span>
          ))}
        </div>

        {/* Page header */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-text-main mb-4 tracking-tight">{title}</h1>
          {intro && <div className="text-base text-text-dim leading-relaxed">{intro}</div>}
        </div>

        {/* Content */}
        <div className="flex flex-col gap-10">
          {children}
        </div>
        
        <div className="h-12" />
      </div>
    </main>
  );
}
