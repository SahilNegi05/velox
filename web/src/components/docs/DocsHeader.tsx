import { Link } from 'react-router-dom';
import { Database, Search, Bell } from 'lucide-react';
import { APP_NAME } from '../../constants';

export function DocsHeader() {
  return (
    <header className="sticky top-0 z-50 flex items-center justify-between whitespace-nowrap border-b border-border-dark bg-background-dark px-6 py-3">
      <div className="flex items-center gap-8">
        <Link to="/" className="flex items-center gap-3 text-white">
          <div className="size-8 text-primary"><Database className="w-8 h-8" /></div>
          <h2 className="text-xl font-bold leading-tight tracking-tight">{APP_NAME}</h2>
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          <Link className="text-text-muted hover:text-primary transition-colors text-sm font-medium" to="/docs">Docs</Link>
          <a className="text-text-muted hover:text-primary transition-colors text-sm font-medium" href="#">Pricing</a>
          <a className="text-text-muted hover:text-primary transition-colors text-sm font-medium" href="#">Support</a>
          <a className="text-white text-sm font-medium border-b-2 border-primary py-4 -my-4" href="#">Console</a>
        </nav>
      </div>
      <div className="flex flex-1 justify-end gap-6 items-center">
        <label className="hidden md:flex flex-col min-w-[160px] h-9 max-w-[256px] group">
          <div className="flex w-full flex-1 items-stretch rounded-lg h-full bg-surface-dark border border-border-dark group-focus-within:border-primary transition-colors">
            <div className="text-text-muted flex items-center justify-center pl-3 pr-1">
              <Search className="w-5 h-5" />
            </div>
            <input className="w-full bg-transparent text-white placeholder:text-text-muted text-sm border-none focus:ring-0 px-2 outline-none" placeholder="Search docs..." />
            <div className="flex items-center pr-2">
              <kbd className="hidden lg:inline-flex items-center gap-1 rounded border border-border-dark bg-surface-dark-lighter px-2 font-mono text-[10px] font-medium text-text-muted">⌘K</kbd>
            </div>
          </div>
        </label>
        <div className="h-6 w-px bg-border-dark hidden md:block" />
        <button className="flex items-center gap-2 text-text-muted hover:text-white">
          <Bell className="w-6 h-6" />
        </button>
        <Link to="/login" className="flex h-9 px-4 items-center justify-center rounded-lg bg-primary hover:bg-primary-hover transition-colors text-white text-sm font-bold shadow-[0_0_15px_-3px_rgba(6,182,212,0.4)]">
          Log In
        </Link>
      </div>
    </header>
  );
}
