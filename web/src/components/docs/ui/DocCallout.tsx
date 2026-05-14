import { ReactNode } from 'react';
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
    <div className={cn(
      "p-4 rounded-xl border flex gap-3 my-2",
      isWarning ? "bg-amber-50 border-amber-200" : "bg-primary/5 border-primary/20"
    )}>
      <div className="flex-shrink-0 mt-0.5">
        {isWarning ? (
          <AlertTriangle className="w-5 h-5 text-amber-500" />
        ) : (
          <Info className="w-5 h-5 text-primary" />
        )}
      </div>
      <div>
        <h4 className={cn(
          "font-semibold text-sm mb-1",
          isWarning ? "text-amber-800" : "text-text-main"
        )}>
          {title}
        </h4>
        <div className={cn(
          "text-sm leading-relaxed",
          isWarning ? "text-amber-700/80" : "text-text-dim"
        )}>
          {children}
        </div>
      </div>
    </div>
  );
}
