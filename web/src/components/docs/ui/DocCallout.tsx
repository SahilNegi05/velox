import type { ReactNode } from 'react';
import { Info, AlertTriangle } from 'lucide-react';
import { cn } from '../../../lib/utils';

interface DocCalloutProps {
  type?: 'info' | 'warning';
  title: string;
  children: ReactNode;
}

export function DocCallout({ type = 'info', title, children }: DocCalloutProps) {
  const isWarning = type === 'warning';

  return (
    <div
      className={cn(
        'my-2 flex gap-3 rounded-xl border p-4',
        isWarning ? 'border-amber-200 bg-amber-50' : 'bg-primary/5 border-primary/20'
      )}
    >
      <div className="mt-0.5 flex-shrink-0">
        {isWarning ? (
          <AlertTriangle className="h-5 w-5 text-amber-500" />
        ) : (
          <Info className="h-5 w-5 text-primary" />
        )}
      </div>
      <div>
        <h4
          className={cn(
            'mb-1 text-sm font-semibold',
            isWarning ? 'text-amber-800' : 'text-text-main'
          )}
        >
          {title}
        </h4>
        <div
          className={cn(
            'text-sm leading-relaxed',
            isWarning ? 'text-amber-700/80' : 'text-text-dim'
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
