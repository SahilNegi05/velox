import { Link } from 'react-router-dom';
import { Database, Search, Bell } from 'lucide-react';
import { APP_NAME } from '../../constants';

export function DocsHeader() {
  return (
    <header className="sticky top-0 z-50 flex items-center justify-between whitespace-nowrap border-b border-surface-border bg-background-app/90 backdrop-blur-md px-6 py-3">
      <div className="flex items-center gap-8">
        <Link to="/" className="flex items-center gap-3 text-text-main">
          <div className="size-8 text-primary"><Database className="w-8 h-8" /></div>
          <h2 className="text-xl font-bold leading-tight tracking-tight">{APP_NAME}</h2>
        </Link>
        <nav className="hidden md:flex items-center gap-8">
          <Link className="text-text-main font-bold text-sm border-b-2 border-primary py-4 -my-4" to="/docs">Docs</Link>
          <a className="text-text-dim hover:text-text-main transition-colors text-sm font-semibold" href="#">Pricing</a>
          <a className="text-text-dim hover:text-text-main transition-colors text-sm font-semibold" href="#">Support</a>
          <a className="text-text-dim hover:text-text-main transition-colors text-sm font-semibold" href="#">Console</a>
        </nav>
      </div>
      <div className="flex flex-1 justify-end gap-6 items-center">
        <label className="hidden md:flex flex-col min-w-[160px] h-10 max-w-[256px] group">
          <div className="flex w-full flex-1 items-stretch rounded-full h-full bg-surface border border-surface-border group-focus-within:border-primary group-focus-within:ring-2 ring-primary/20 transition-all">
            <div className="text-text-dim flex items-center justify-center pl-3 pr-1">
              <Search className="w-4 h-4" />
            </div>
            <input className="w-full bg-transparent text-text-main placeholder:text-text-dim text-sm border-none focus:ring-0 px-2 outline-none" placeholder="Search docs..." />
            <div className="flex items-center pr-3">
              <kbd className="hidden lg:inline-flex items-center gap-1 rounded border border-surface-border bg-background-app px-2 font-mono text-[10px] font-bold text-text-dim">⌘K</kbd>
            </div>
          </div>
        </label>
        <div className="h-6 w-px bg-surface-border hidden md:block" />
        <button className="flex items-center gap-2 text-text-dim hover:text-text-main transition-colors">
          <Bell className="w-5 h-5" />
        </button>
        <Link to="/login" className="flex h-10 px-6 items-center justify-center rounded-full bg-dark hover:bg-dark/90 transition-colors text-white text-sm font-bold">
          Log In
        </Link>
      </div>
    </header>
  );
}
