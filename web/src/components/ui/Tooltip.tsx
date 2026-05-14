import type { ReactElement, ReactNode } from 'react';
import { cloneElement, isValidElement, useId } from 'react';
import { cn } from '../../lib/utils';

/** Wraps the app so tooltip IDs stay unique; no external provider required beyond this pass-through. */
export function TooltipProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

type TooltipSide = 'top' | 'right' | 'bottom' | 'left';

const SIDE_STYLES: Record<TooltipSide, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2 origin-bottom',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2 origin-top',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2 origin-right',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2 origin-left',
};

/**
 * Accessible hover / focus-within tooltip without Radix (avoids duplicate-React issues with Vite + React 19).
 * Wraps a single interactive child when possible so keyboard focus still shows the label.
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  disabled = false,
}: {
  content: string;
  children: ReactNode;
  side?: TooltipSide;
  disabled?: boolean;
}) {
  const id = useId();

  if (disabled) {
    return <>{children}</>;
  }

  const bubble = (
    <span
      id={id}
      role="tooltip"
      className={cn(
        'bj-tooltip-floating pointer-events-none absolute z-[500] max-w-xs rounded-lg border border-surface-border',
        'bg-text-main px-3 py-1.5 text-left text-xs font-medium leading-snug text-background-app shadow-lg',
        'scale-95 opacity-0 transition-all delay-100 duration-200',
        'group-hover/tooltip:scale-100 group-hover/tooltip:opacity-100 group-hover/tooltip:delay-0',
        'group-focus-within/tooltip:scale-100 group-focus-within/tooltip:opacity-100',
        'select-none whitespace-normal',
        SIDE_STYLES[side]
      )}
    >
      {content}
    </span>
  );

  // Single element child: merge aria-describedby for screen readers
  if (isValidElement(children)) {
    const el = children as ReactElement<{ 'aria-describedby'?: string; className?: string }>;
    const prev = el.props['aria-describedby'];
    return (
      <span className="group/tooltip relative inline-flex max-w-full">
        {cloneElement(el, {
          'aria-describedby': prev ? `${prev} ${id}` : id,
          className: cn(el.props.className, 'outline-none'),
        })}
        {bubble}
      </span>
    );
  }

  return (
    <span className="group/tooltip relative inline-flex max-w-full">
      {children}
      {bubble}
    </span>
  );
}
