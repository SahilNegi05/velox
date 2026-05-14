import { useAuth } from '../auth/AuthContext';
import { Link } from 'react-router-dom';
import { Database, Activity, Key, CreditCard, ChevronRight, Settings } from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';

export default function Dashboard() {
  const { user } = useAuth();

  const quickStats = [
    {
      label: 'Active Instances',
      value: '2',
      icon: Database,
      color: 'bg-primary/10 text-primary border-primary/20',
      title: 'Running Clusters',
    },
    {
      label: 'Total Operations',
      value: '1.4M',
      icon: Activity,
      color: 'bg-secondary/10 text-secondary border-secondary/20',
      title: 'Cache Hits/Misses',
    },
    {
      label: 'Memory Usage',
      value: '450MB',
      icon: CreditCard,
      color: 'bg-accent/10 text-accent border-accent/20',
      title: 'Allocated RAM',
    },
  ];

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-10">
        {/* Top Control Panel */}
        <div className="flex flex-col gap-6 lg:flex-row">
          <div className="card-dark relative flex flex-1 flex-col justify-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1A1A2E] to-[#111222] p-10 shadow-2xl">
            <div className="bg-primary/20 pointer-events-none absolute right-0 top-0 h-64 w-64 -translate-y-1/3 translate-x-1/3 transform rounded-full blur-[80px]"></div>
            <div className="relative z-10">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-primary backdrop-blur-md">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500"></span>
                SYSTEM HEALTHY
              </div>
              <h1 className="mb-4 text-3xl font-bold leading-tight text-white md:text-4xl">
                Control Plane
              </h1>
              <p className="mb-8 max-w-md text-sm leading-relaxed text-white/60">
                Welcome back, {user?.email?.split('@')[0]}. You are currently using 45% of your free
                tier memory quota across 2 regions.
              </p>
              <Link
                to="/dashboard/instances"
                className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
              >
                Manage Deployments <ChevronRight className="h-4 w-4 opacity-70" />
              </Link>
            </div>
          </div>

          {/* Quick Stats Grid */}
          <div className="grid shrink-0 grid-rows-3 gap-4 lg:w-[350px]">
            {quickStats.map((stat, idx) => (
              <div
                key={idx}
                className={`card-soft flex items-center justify-between rounded-2xl border p-5 shadow-sm ${stat.color.replace('bg-', 'hover:bg-').replace('/10', '/5')} transition-colors`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.color}`}
                  >
                    <stat.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="mb-0.5 text-xs font-bold uppercase tracking-wider text-text-dim">
                      {stat.label}
                    </h3>
                    <p className="text-sm font-semibold text-text-main">{stat.title}</p>
                  </div>
                </div>
                <div className="font-mono text-xl font-bold text-text-main">{stat.value}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Lower Section */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            <h3 className="text-lg font-bold text-text-main">Recent Activity</h3>
            <div className="card-soft overflow-hidden rounded-2xl shadow-sm">
              <div className="divide-y divide-surface-border">
                {[
                  {
                    action: 'Instance Created',
                    target: 'prod-cache-us',
                    time: '2 hours ago',
                    icon: Database,
                  },
                  {
                    action: 'API Key Generated',
                    target: 'sk_live_****',
                    time: 'Yesterday',
                    icon: Key,
                  },
                  {
                    action: 'Configuration Updated',
                    target: 'dev-cache-eu',
                    time: 'Oct 21, 2026',
                    icon: Settings,
                  },
                ].map((log, i) => (
                  <div
                    key={i}
                    className="hover:bg-surface/50 flex items-center justify-between p-4 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-surface text-text-dim">
                        <log.icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-text-main">{log.action}</p>
                        <p className="mt-0.5 font-mono text-xs text-text-dim">{log.target}</p>
                      </div>
                    </div>
                    <span className="text-xs text-text-dim">{log.time}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-6 lg:col-span-1">
            <h3 className="text-lg font-bold text-text-main">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-4">
              <Link
                to="/dashboard/instances"
                className="card-soft hover:border-primary/40 group flex flex-col items-center justify-center rounded-2xl p-5 text-center transition-all hover:shadow-md"
              >
                <Database className="mb-3 h-6 w-6 text-primary" />
                <span className="text-sm font-bold text-text-main">New Cache</span>
              </Link>
              <Link
                to="/dashboard/apikeys"
                className="card-soft hover:border-primary/40 group flex flex-col items-center justify-center rounded-2xl p-5 text-center transition-all hover:shadow-md"
              >
                <Key className="mb-3 h-6 w-6 text-primary" />
                <span className="text-sm font-bold text-text-main">API Keys</span>
              </Link>
              <Link
                to="/dashboard/metrics"
                className="card-soft hover:border-primary/40 group col-span-2 flex flex-col items-center justify-center rounded-2xl p-5 text-center transition-all hover:shadow-md"
              >
                <Activity className="mb-3 h-6 w-6 text-primary" />
                <span className="text-sm font-bold text-text-main">View Telemetry</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
