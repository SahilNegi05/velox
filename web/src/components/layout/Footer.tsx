import { APP_NAME } from '../../constants';

export function Footer() {
  return (
    <footer className="z-10 mt-auto w-full border-t border-surface-border bg-surface px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 md:flex-row">
        <div className="flex flex-col items-center gap-2 md:items-start">
          <span className="text-lg font-bold tracking-tight text-text-main">
            <span className="text-primary">{APP_NAME}</span>
          </span>
          <p className="font-mono text-[10px] uppercase tracking-wider text-text-dim">
            © 2026 {APP_NAME}. High-Performance Go Cache.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-6">
          <a
            href="#"
            className="text-xs font-semibold text-text-dim transition-colors hover:text-text-main"
          >
            Network Status
          </a>
          <a
            href="#"
            className="text-xs font-semibold text-text-dim transition-colors hover:text-text-main"
          >
            Privacy Policy
          </a>
          <a
            href="#"
            className="text-xs font-semibold text-text-dim transition-colors hover:text-text-main"
          >
            Service Terms
          </a>
          <a
            href="#"
            className="text-xs font-semibold text-text-dim transition-colors hover:text-text-main"
          >
            Sustainability
          </a>
          <a
            href="#"
            className="text-xs font-semibold text-text-dim transition-colors hover:text-text-main"
          >
            Global Regions
          </a>
        </div>
      </div>
    </footer>
  );
}
