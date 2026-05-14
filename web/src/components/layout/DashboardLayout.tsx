import { useAuth } from '../../auth/AuthContext';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  LogOut, Search, Bell, ChevronDown
} from 'lucide-react';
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
    { label: 'Overview', path: '/dashboard' },
    { label: 'Instances', path: '/dashboard/instances' },
    { label: 'API Keys', path: '/dashboard/apikeys' },
    { label: 'Metrics', path: '/dashboard/metrics' },
    { label: 'Settings', path: '/dashboard/settings' },
  ];

  return (
    <div className="min-h-screen bg-background-app text-text-main flex flex-col font-sans relative selection:bg-primary/30">
      {/* Background ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/5 rounded-full blur-[120px] pointer-events-none"></div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-50 w-full border-b border-surface-border/60 bg-background-app/80 backdrop-blur-xl">
        {/* Top bar (Context & Actions) */}
        <div className="max-w-6xl mx-auto w-full px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center text-text-main hover:opacity-80 transition-opacity">
              <div className="w-7 h-7 text-primary">
                <Logo />
              </div>
            </Link>
            <div className="w-px h-6 bg-surface-border/60 transform rotate-12 mx-1"></div>
            
            {/* Account Selector */}
            <div className="flex items-center gap-2 cursor-pointer hover:bg-surface/60 px-2 py-1.5 rounded-lg transition-colors border border-transparent hover:border-surface-border/50">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-primary to-primary-hover flex items-center justify-center text-white text-xs font-bold shadow-inner">
                {user?.email?.charAt(0).toUpperCase() || 'U'}
              </div>
              <span className="text-sm font-semibold">{user?.email?.split('@')[0]}</span>
              <span className="text-text-dim text-[10px] uppercase tracking-wider font-bold bg-surface border border-surface-border/60 px-1.5 py-0.5 rounded ml-1">Free</span>
              <ChevronDown className="w-3.5 h-3.5 text-text-dim ml-1" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative hidden md:flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-text-dim" />
              <input 
                type="text" 
                placeholder="Search resources... (⌘K)" 
                className="bg-surface/50 border border-surface-border/50 rounded-lg pl-9 pr-4 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50 focus:border-primary/50 w-64 text-text-main placeholder:text-text-dim/60 transition-all shadow-sm"
              />
            </div>
            <div className="w-px h-6 bg-surface-border/60 mx-1"></div>
            <ThemeToggle />
            <button className="text-text-dim hover:text-text-main transition-colors">
              <Bell className="w-5 h-5" />
            </button>
            <button onClick={handleLogout} className="text-text-dim hover:text-red-500 transition-colors ml-1 p-1" title="Logout">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom bar (Tabs) */}
        <div className="max-w-6xl mx-auto w-full px-6 flex items-center gap-8 -mb-[1px]">
          {navLinks.map((link) => {
            // Exact match for overview, prefix match for others
            const active = link.path === '/dashboard' 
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
                  <div className="absolute bottom-0 left-0 w-full h-[2px] bg-primary rounded-t-full shadow-[0_-2px_8px_rgba(184,164,255,0.6)]"></div>
                )}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-10 relative z-10">
        {children}
      </main>
    </div>
  );
}
