import { Link } from 'react-router-dom';
import { Database, Search, Bell } from 'lucide-react';
import { APP_NAME } from '../../constants';
import { useState, useRef, useEffect } from 'react';

export function DocsHeader() {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const NOTIFICATIONS = [
    {
      id: 1,
      title: 'Velox v2.4.0 Released',
      desc: 'New kernel features and latency improvements.',
      time: '2h ago',
      read: false,
    },
    {
      id: 2,
      title: 'Scheduled Maintenance',
      desc: 'EU-Central-1 will undergo maintenance this Sunday.',
      time: '1d ago',
      read: true,
    },
    {
      id: 3,
      title: 'Welcome to Velox Docs',
      desc: 'Start by exploring the Quick Start guide.',
      time: '3d ago',
      read: true,
    },
  ];

  return (
    <header className="bg-background-app/90 sticky top-0 z-50 whitespace-nowrap border-b border-surface-border px-6 py-3 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-[1600px] items-center justify-between">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-3 text-text-main">
            <div className="size-8 text-primary">
              <Database className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold leading-tight tracking-tight">{APP_NAME}</h2>
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <Link
              className="-my-4 border-b-2 border-primary py-4 text-sm font-bold text-text-main"
              to="/docs"
            >
              Docs
            </Link>
            <Link
              className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
              to="/pricing"
            >
              Pricing
            </Link>
            <Link
              className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
              to="/support"
            >
              Support
            </Link>
            <Link
              className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
              to="/dashboard"
            >
              Console
            </Link>
          </nav>
        </div>
        <div className="flex flex-1 items-center justify-end gap-6">
          <label className="group hidden h-10 min-w-[160px] max-w-[256px] flex-col md:flex">
            <div className="ring-primary/20 flex h-full w-full flex-1 items-stretch rounded-full border border-surface-border bg-surface transition-all group-focus-within:border-primary group-focus-within:ring-2">
              <div className="flex items-center justify-center pl-3 pr-1 text-text-dim">
                <Search className="h-4 w-4" />
              </div>
              <input
                className="w-full border-none bg-transparent px-2 text-sm text-text-main outline-none placeholder:text-text-dim focus:ring-0"
                placeholder="Search docs..."
              />
              <div className="flex items-center pr-3">
                <kbd className="hidden items-center gap-1 rounded border border-surface-border bg-background-app px-2 font-mono text-[10px] font-bold text-text-dim lg:inline-flex">
                  ⌘K
                </kbd>
              </div>
            </div>
          </label>
          <div className="hidden h-6 w-px bg-surface-border md:block" />
          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
              className="relative flex items-center gap-2 rounded-full p-2 text-text-dim transition-colors hover:bg-surface hover:text-text-main"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute right-2.5 top-2 h-2 w-2 animate-pulse rounded-full border-2 border-background-app bg-primary"></span>
            </button>

            {isNotificationsOpen && (
              <div className="bg-surface/80 animate-in fade-in zoom-in-95 absolute right-0 top-full z-50 mt-3 w-[340px] overflow-hidden rounded-2xl border border-surface-border shadow-2xl backdrop-blur-2xl duration-200">
                <div className="border-surface-border/50 bg-background-app/30 flex items-center justify-between border-b px-5 py-4">
                  <span className="text-sm font-semibold tracking-tight text-text-main">
                    Notifications
                  </span>
                  <button className="text-[11px] font-medium text-text-dim transition-colors hover:text-text-main">
                    Mark all read
                  </button>
                </div>
                <div className="flex max-h-[320px] flex-col overflow-y-auto overscroll-contain">
                  {NOTIFICATIONS.map((note) => (
                    <div
                      key={note.id}
                      className="border-surface-border/30 group relative flex cursor-pointer flex-col border-b p-4 pl-6 transition-colors hover:bg-white/5"
                    >
                      {!note.read && (
                        <div className="absolute left-2.5 top-5 h-1.5 w-1.5 rounded-full bg-primary" />
                      )}
                      <div className="flex items-start justify-between gap-4">
                        <span
                          className={`text-sm tracking-tight ${!note.read ? 'font-semibold text-text-main' : 'text-text-main/80 font-medium'}`}
                        >
                          {note.title}
                        </span>
                        <span className="whitespace-nowrap pt-0.5 text-[10px] text-text-dim">
                          {note.time}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-text-dim">
                        {note.desc}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="border-surface-border/50 bg-background-app/30 cursor-pointer border-t p-3 text-center transition-colors hover:bg-white/5">
                  <span className="text-xs font-medium text-text-dim transition-colors hover:text-text-main">
                    View all
                  </span>
                </div>
              </div>
            )}
          </div>
          <Link
            to="/login"
            className="hover:bg-dark/90 flex h-10 items-center justify-center rounded-full bg-dark px-6 text-sm font-bold text-white transition-colors"
          >
            Log In
          </Link>
        </div>
      </div>
    </header>
  );
}
