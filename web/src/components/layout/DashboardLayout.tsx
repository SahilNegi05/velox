import { useAuth } from '../../auth/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { LogOut, Search, Bell, ChevronDown } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { ThemeToggle } from '../ui/ThemeToggle';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navLinks = [
    { label: 'Overview',      path: '/dashboard' },
    { label: 'Instances',     path: '/dashboard/instances' },
    { label: 'API Keys',      path: '/dashboard/apikeys' },
    { label: 'Metrics',       path: '/dashboard/metrics' },
    { label: 'Cache Browser', path: '/dashboard/cache-browser' },
    { label: 'Settings',      path: '/dashboard/settings' },
  ];

  return (
    <div className="selection:bg-primary/30 relative flex min-h-screen flex-col bg-background-app font-sans text-text-main">
      {/* Background ambient glow */}
      <div className="bg-primary/5 pointer-events-none fixed left-1/2 top-0 h-[400px] w-[800px] -translate-x-1/2 rounded-full blur-[120px]"></div>

      {/* Top Navigation */}
      <header className="border-surface-border/60 bg-background-app/80 sticky top-0 z-50 w-full border-b backdrop-blur-xl">
        {/* Top bar (Context & Actions) */}
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="flex items-center text-text-main transition-opacity hover:opacity-80"
            >
              <div className="h-7 w-7 text-primary">
                <Logo />
              </div>
            </Link>
            <div className="bg-surface-border/60 mx-1 h-6 w-px rotate-12 transform"></div>

            {/* Account Selector */}
            <div className="hover:bg-surface/60 hover:border-surface-border/50 flex cursor-pointer items-center gap-2 rounded-lg border border-transparent px-2 py-1.5 transition-colors">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-gradient-to-br from-primary to-primary-hover text-xs font-bold text-white shadow-inner">
                {user?.email?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className="text-sm font-semibold">{user?.email?.split('@')[0]}</span>
              <span className="border-surface-border/60 ml-1 rounded border bg-surface px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-text-dim">
                Free
              </span>
              <ChevronDown className="ml-1 h-3.5 w-3.5 text-text-dim" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative hidden items-center md:flex">
              <Search className="absolute left-3 h-4 w-4 text-text-dim" />
              <input
                type="text"
                placeholder="Search resources... (⌘K)"
                className="bg-surface/50 border-surface-border/50 focus:ring-primary/50 focus:border-primary/50 placeholder:text-text-dim/60 w-64 rounded-lg border py-1.5 pl-9 pr-4 text-sm text-text-main shadow-sm transition-all focus:outline-none focus:ring-1"
              />
            </div>
            <div className="bg-surface-border/60 mx-1 h-6 w-px"></div>
            <ThemeToggle />
            <button className="text-text-dim transition-colors hover:text-text-main">
              <Bell className="h-5 w-5" />
            </button>
            <button
              onClick={handleLogout}
              className="ml-1 p-1 text-text-dim transition-colors hover:text-red-500"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Bottom bar (Tabs) */}
        <div className="mx-auto -mb-[1px] flex w-full max-w-6xl items-center gap-8 px-6">
          {navLinks.map((link) => {
            // Exact match for overview, prefix match for others
            const active =
              link.path === '/dashboard'
                ? location.pathname === '/dashboard'
                : location.pathname.startsWith(link.path);

            return (
              <Link
                key={link.label}
                to={link.path}
                className={`relative py-3.5 text-sm font-medium transition-colors ${
                  active ? 'text-text-main' : 'text-text-dim hover:text-text-main'
                }`}
              >
                {link.label}
                {active && (
                  <div className="absolute bottom-0 left-0 h-[2px] w-full rounded-t-full bg-primary shadow-[0_-2px_8px_rgba(184,164,255,0.6)]"></div>
                )}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
    </div>
  );
}
