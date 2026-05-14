// pages/Dashboard.tsx — ByteJar authenticated dashboard
import { useAuth } from '../auth/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Database, LogOut, LayoutDashboard, Activity, Key, CreditCard, 
  ChevronRight, Search, Bell, Settings, MessageSquare, BookOpen, Calendar
} from 'lucide-react';
import { APP_NAME } from '../constants';
import { Logo } from '../components/ui/Logo';
import { ThemeToggle } from '../components/ui/ThemeToggle';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const quickStats = [
    { label: 'Active Instances',   value: '2', icon: Database, color: 'bg-primary text-white', title: 'Running Clusters' },
    { label: 'Total Operations', value: '1.4M', icon: Activity,     color: 'bg-secondary text-dark', title: 'Cache Hits/Misses' },
    { label: 'Memory Usage',    value: '450MB', icon: CreditCard,    color: 'bg-accent text-dark', title: 'Allocated RAM' },
  ];

  const sidebarLinks = [
    { icon: LayoutDashboard, label: 'Dashboard', active: true },
    { icon: Database, label: 'Instances' },
    { icon: Key, label: 'API Keys' },
    { icon: Activity, label: 'Metrics' },
    { icon: Settings, label: 'Settings' },
  ];

  return (
    <div className="min-h-screen bg-background-app text-text-main flex font-sans">
      
      {/* Left Sidebar */}
      <aside className="w-64 border-r border-surface-border bg-background-app flex flex-col justify-between hidden md:flex h-screen sticky top-0">
        <div>
          {/* Logo */}
          <div className="p-8">
            <Link to="/" className="flex items-center gap-3">
              <div className="size-8 text-primary">
                <Logo />
              </div>
              <span className="text-text-main text-2xl font-bold tracking-tight">{APP_NAME}</span>
            </Link>
          </div>

          {/* Nav Links */}
          <nav className="px-4 space-y-2 mt-4">
            {sidebarLinks.map((link) => (
              <a
                key={link.label}
                href="#"
                className={`flex items-center gap-4 px-4 py-3 rounded-2xl transition-all ${
                  link.active 
                    ? 'bg-surface shadow-sm font-semibold text-text-main' 
                    : 'text-text-dim hover:text-text-main hover:bg-surface/50'
                }`}
              >
                <link.icon className="w-5 h-5" />
                <span>{link.label}</span>
              </a>
            ))}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="p-8">
          <button
            onClick={handleLogout}
            className="flex items-center gap-4 text-text-dim hover:text-text-main font-medium transition-colors w-full"
          >
            <div className="p-2 bg-dark rounded-full text-white">
              <LogOut className="w-4 h-4 ml-0.5" />
            </div>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen max-w-7xl mx-auto w-full px-6 lg:px-12 py-8">
        
        {/* Top Header */}
        <header className="flex items-center justify-between mb-12">
          {/* Search */}
          <div className="relative w-full max-w-md hidden sm:block">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-text-dim" />
            <input 
              type="text" 
              placeholder="Search for an instance, metric, etc..." 
              className="w-full bg-transparent border-none focus:ring-0 pl-12 py-2 text-text-main placeholder:text-text-dim outline-none text-lg"
            />
          </div>

          {/* Profile & Notifications */}
          <div className="flex items-center gap-6 ml-auto">
            <ThemeToggle />
            <button className="text-text-dim hover:text-text-main transition-colors">
              <MessageSquare className="w-6 h-6" />
            </button>
            <button className="relative text-text-dim hover:text-text-main transition-colors">
              <Bell className="w-6 h-6" />
              <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border border-background-app"></span>
            </button>
            <div className="w-10 h-10 rounded-full bg-primary/20 border-2 border-primary overflow-hidden flex items-center justify-center text-primary font-bold">
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>
          </div>
        </header>

        <h2 className="text-2xl font-bold text-text-main mb-6">Overview</h2>

        {/* Big Dark Hero Card */}
        <div className="card-dark p-8 md:p-12 mb-12 relative overflow-hidden flex flex-col lg:flex-row gap-8 lg:items-center justify-between">
          <div className="z-10 max-w-sm">
            <p className="text-primary/90 text-lg mb-2">Hi, {user?.email?.split('@')[0]}!</p>
            <h1 className="text-4xl lg:text-5xl font-bold leading-tight mb-8">
              Your control plane is ready.
            </h1>
            <button className="bg-surface text-text-main px-8 py-3 rounded-full font-semibold hover:bg-surface-border transition-colors inline-flex items-center gap-2">
              SEE ALL <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Colorful floating stat cards */}
          <div className="flex gap-4 lg:gap-6 z-10 overflow-x-auto pb-4 lg:pb-0 hide-scrollbar flex-1 lg:justify-end">
            {quickStats.map((stat, idx) => (
              <div 
                key={stat.label} 
                className={`${stat.color} rounded-3xl p-6 min-w-[180px] w-full max-w-[220px] flex flex-col justify-between shadow-lg relative overflow-hidden group hover:-translate-y-2 transition-transform duration-300`}
              >
                <div className="flex justify-between items-start mb-12">
                  <span className="font-mono text-sm opacity-60">0{idx + 1}</span>
                  <div className="flex gap-1">
                    <span className="w-1 h-1 rounded-full bg-dark"></span>
                    <span className="w-1 h-1 rounded-full bg-dark"></span>
                  </div>
                </div>
                <div>
                  <stat.icon className="w-8 h-8 mb-4 opacity-80" />
                  <h3 className="font-bold text-lg leading-tight mb-1">{stat.title}</h3>
                  <p className="text-sm opacity-70">{stat.value} • {stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lower Grid Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Quick Actions / Statistics */}
          <div className="lg:col-span-2">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-text-main">Quick Actions</h3>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[
                { value: 'Tenant', label: 'Create new instance', icon: Database },
                { value: 'API Key', label: 'Generate token', icon: Key },
                { value: 'Metrics', label: 'View analytics', icon: Activity },
              ].map((stat, i) => (
                <div key={i} className="card-soft p-6 flex flex-col items-center justify-center text-center group cursor-pointer">
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <stat.icon className="w-6 h-6" />
                  </div>
                  <h4 className="text-3xl font-bold text-text-main mb-1">{stat.value}</h4>
                  <p className="text-text-dim text-sm">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* Recent Items List */}
            <div className="mt-12">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-text-main">My Instances</h3>
                <a href="#" className="text-sm text-text-dim hover:text-text-main">View all</a>
              </div>
              
              <div className="space-y-4">
                {[
                  { name: 'prod-cache-us', region: 'US East (N. Virginia)', date: '21 Oct, 2026', color: 'bg-secondary' },
                  { name: 'dev-cache-eu', region: 'EU West (London)', date: '18 Oct, 2026', color: 'bg-primary' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between group cursor-pointer hover:bg-surface p-2 rounded-2xl transition-colors -mx-2">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl ${item.color} flex items-center justify-center text-text-main shadow-sm`}>
                        <Database className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-text-main">{item.name}</h4>
                        <p className="text-sm text-text-dim">{item.region}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-8">
                      <span className="text-sm text-text-dim hidden sm:block">{item.date}</span>
                      <button className="text-text-dim hover:text-text-main">
                        <div className="flex gap-1">
                          <span className="w-1 h-1 rounded-full bg-current"></span>
                          <span className="w-1 h-1 rounded-full bg-current"></span>
                          <span className="w-1 h-1 rounded-full bg-current"></span>
                        </div>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Sidebar (System Status / Calendar) */}
          <div className="lg:col-span-1">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-text-main">System Status</h3>
              <div className="flex gap-2">
                <button className="text-text-dim hover:text-text-main">&lt;</button>
                <button className="text-text-dim hover:text-text-main">&gt;</button>
              </div>
            </div>
            
            <div className="card-soft p-6 mb-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div>
                <span className="font-bold text-text-main">All Systems Operational</span>
              </div>
              <p className="text-sm text-text-dim leading-relaxed">
                Cache instances in all regions are operating normally. 99.99% uptime this month.
              </p>
            </div>

            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-text-main">Upcoming Maintenance</h3>
              <a href="#" className="text-sm text-text-dim hover:text-text-main">View all</a>
            </div>

            <div className="card-soft p-4 flex items-center gap-4 cursor-pointer group hover:border-primary/50 transition-colors">
              <div className="w-12 h-12 rounded-xl bg-dark text-accent flex items-center justify-center shrink-0">
                <Activity className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-text-dim mb-1">10:00 - 12:30 (UTC)</p>
                <h4 className="font-bold text-text-main text-sm leading-tight">Database Engine Upgrade: US East</h4>
              </div>
              <ChevronRight className="w-5 h-5 text-text-dim group-hover:text-text-main" />
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
