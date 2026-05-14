import { useAuth } from '../auth/AuthContext';
import { Link } from 'react-router-dom';
import { 
  Database, Activity, Key, CreditCard, ChevronRight, Settings 
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';

export default function Dashboard() {
  const { user } = useAuth();

  const quickStats = [
    { label: 'Active Instances',   value: '2', icon: Database, color: 'bg-primary/10 text-primary border-primary/20', title: 'Running Clusters' },
    { label: 'Total Operations', value: '1.4M', icon: Activity,     color: 'bg-secondary/10 text-secondary border-secondary/20', title: 'Cache Hits/Misses' },
    { label: 'Memory Usage',    value: '450MB', icon: CreditCard,    color: 'bg-accent/10 text-accent border-accent/20', title: 'Allocated RAM' },
  ];

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-10">
        
        {/* Top Control Panel */}
        <div className="flex flex-col lg:flex-row gap-6">
          <div className="flex-1 card-dark p-10 relative overflow-hidden flex flex-col justify-center border border-white/10 shadow-2xl rounded-3xl bg-gradient-to-br from-[#1A1A2E] to-[#111222]">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 blur-[80px] rounded-full pointer-events-none transform translate-x-1/3 -translate-y-1/3"></div>
            <div className="z-10 relative">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-primary mb-6 backdrop-blur-md">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                SYSTEM HEALTHY
              </div>
              <h1 className="text-3xl md:text-4xl font-bold leading-tight mb-4 text-white">
                Control Plane
              </h1>
              <p className="text-white/60 mb-8 max-w-md text-sm leading-relaxed">
                Welcome back, {user?.email?.split('@')[0]}. You are currently using 45% of your free tier memory quota across 2 regions.
              </p>
              <Link to="/dashboard/instances" className="bg-white/10 hover:bg-white/20 text-white px-6 py-2.5 rounded-xl font-semibold transition-all inline-flex items-center gap-2 border border-white/10 backdrop-blur-sm text-sm w-fit">
                Manage Deployments <ChevronRight className="w-4 h-4 opacity-70" />
              </Link>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="lg:w-[350px] shrink-0 grid grid-rows-3 gap-4">
            {quickStats.map((stat, idx) => (
              <div key={idx} className={`card-soft p-5 flex items-center justify-between border shadow-sm rounded-2xl ${stat.color.replace('bg-', 'hover:bg-').replace('/10', '/5')} transition-colors`}>
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-text-dim uppercase tracking-wider mb-0.5">{stat.label}</h3>
                    <p className="text-sm font-semibold text-text-main">{stat.title}</p>
                  </div>
                </div>
                <div className="font-mono text-xl font-bold text-text-main">{stat.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Lower Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 flex flex-col gap-6">
            <h3 className="text-lg font-bold text-text-main">Recent Activity</h3>
            <div className="card-soft rounded-2xl overflow-hidden shadow-sm">
              <div className="divide-y divide-surface-border">
                {[
                  { action: 'Instance Created', target: 'prod-cache-us', time: '2 hours ago', icon: Database },
                  { action: 'API Key Generated', target: 'sk_live_****', time: 'Yesterday', icon: Key },
                  { action: 'Configuration Updated', target: 'dev-cache-eu', time: 'Oct 21, 2026', icon: Settings },
                ].map((log, i) => (
                  <div key={i} className="p-4 flex items-center justify-between hover:bg-surface/50 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="w-8 h-8 rounded-lg bg-surface border border-surface-border flex items-center justify-center text-text-dim">
                        <log.icon className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-text-main">{log.action}</p>
                        <p className="text-xs text-text-dim font-mono mt-0.5">{log.target}</p>
                      </div>
                    </div>
                    <span className="text-xs text-text-dim">{log.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-1 flex flex-col gap-6">
            <h3 className="text-lg font-bold text-text-main">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-4">
              <Link to="/dashboard/instances" className="card-soft p-5 rounded-2xl flex flex-col items-center justify-center text-center hover:border-primary/40 hover:shadow-md transition-all group">
                <Database className="w-6 h-6 text-primary mb-3 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold text-text-main">New Cache</span>
              </Link>
              <Link to="/dashboard/apikeys" className="card-soft p-5 rounded-2xl flex flex-col items-center justify-center text-center hover:border-primary/40 hover:shadow-md transition-all group">
                <Key className="w-6 h-6 text-primary mb-3 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold text-text-main">API Keys</span>
              </Link>
              <Link to="/dashboard/metrics" className="card-soft p-5 rounded-2xl flex flex-col items-center justify-center text-center hover:border-primary/40 hover:shadow-md transition-all group col-span-2">
                <Activity className="w-6 h-6 text-primary mb-3 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold text-text-main">View Telemetry</span>
              </Link>
            </div>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
