import { APP_NAME } from '../../constants';

export function Footer() {
  return (
    <footer className="w-full border-t border-surface-border bg-surface py-10 px-6 z-10 mt-auto">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
        <div className="flex flex-col items-center md:items-start gap-2">
          <span className="text-lg font-bold text-text-main tracking-tight">
            <span className="text-primary">{APP_NAME}</span>
          </span>
          <p className="text-text-dim text-[10px] font-mono uppercase tracking-wider">
            © 2026 {APP_NAME}. High-Performance Go Cache.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-6">
          <a href="#" className="text-xs font-semibold text-text-dim hover:text-text-main transition-colors">Network Status</a>
          <a href="#" className="text-xs font-semibold text-text-dim hover:text-text-main transition-colors">Privacy Policy</a>
          <a href="#" className="text-xs font-semibold text-text-dim hover:text-text-main transition-colors">Service Terms</a>
          <a href="#" className="text-xs font-semibold text-text-dim hover:text-text-main transition-colors">Sustainability</a>
          <a href="#" className="text-xs font-semibold text-text-dim hover:text-text-main transition-colors">Global Regions</a>
        </div>
      </div>
    </footer>
  );
}
