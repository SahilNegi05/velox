import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Database, Activity, Key, ChevronRight, Settings,
  TrendingUp, Clock, Zap, AlertCircle, Plus, Loader2,
} from 'lucide-react';
import { DashboardLayout } from '../components/layout/DashboardLayout';
import { useAuth } from '../auth/AuthContext';
import { tenantApi, metricsApi } from '../api/client';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtBytes(b: number) {
  if (b === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${(b / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function fmtLatency(us: number) {
  if (us < 1000) return `${us}µs`;
  return `${(us / 1000).toFixed(2)}ms`;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

export default function Dashboard() {
  const { user } = useAuth();

  // ── Data fetching ────────────────────────────────────────────────────────
  const { data: tenantsData, isLoading: tenantsLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.listTenants(),
  });

  const tenantId = tenantsData?.tenants?.[0]?.id ?? '';
  const tenant = tenantsData?.tenants?.[0];

  const { data: live, isLoading: metricsLoading } = useQuery({
    queryKey: ['metrics-live', tenantId],
    queryFn: () => metricsApi.getLive(tenantId),
    enabled: !!tenantId,
    refetchInterval: 15_000,
  });

  const isLoading = tenantsLoading || (!!tenantId && metricsLoading);
  const displayName = user?.email?.split('@')[0] ?? 'there';

  return (
    <DashboardLayout>
      <div className="flex flex-col gap-8">

        {/* ── Hero Banner ──────────────────────────────────────────────────── */}
        <div className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#1A1A2E] to-[#0f1020] p-8 shadow-2xl md:flex-row md:items-center">
          {/* Glow blobs */}
          <div className="pointer-events-none absolute right-0 top-0 h-72 w-72 -translate-y-1/3 translate-x-1/4 rounded-full bg-primary/20 blur-[90px]" />
          <div className="pointer-events-none absolute bottom-0 left-32 h-40 w-40 rounded-full bg-accent/10 blur-[60px]" />

          <div className="relative z-10">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-bold text-green-400 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-400" />
              {tenant ? 'TENANT ACTIVE' : 'SYSTEM READY'}
            </div>
            <h1 className="mb-2 text-3xl font-black leading-tight text-white md:text-4xl">
              Welcome back, {displayName}
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/60">
              {tenant
                ? `Tenant "${tenant.name}" is ${tenant.status}. ${live ? `Running at ${(live.hit_ratio * 100).toFixed(1)}% cache hit rate.` : ''}`
                : 'Set up your first tenant to get started with the cache cluster.'}
            </p>
          </div>

          <div className="relative z-10 flex flex-shrink-0 gap-3">
            {tenant ? (
              <Link
                to="/dashboard/metrics"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition-all hover:bg-white/20"
              >
                View Telemetry <ChevronRight className="h-4 w-4 opacity-70" />
              </Link>
            ) : (
              <Link
                to="/dashboard/instances"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition-all hover:bg-primary/90"
              >
                <Plus className="h-4 w-4" /> Create Tenant
              </Link>
            )}
          </div>
        </div>

        {/* ── KPI Strip ────────────────────────────────────────────────────── */}
        {isLoading ? (
          <div className="flex h-28 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-text-dim" />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              {
                label: 'Total Ops',
                value: live ? fmtNum(live.total_ops) : '—',
                sub: live ? `${fmtNum(live.get_ops)} GET · ${fmtNum(live.set_ops)} SET` : 'no data',
                icon: Activity,
                color: 'border-primary/20 bg-primary/10 text-primary',
              },
              {
                label: 'Hit Rate',
                value: live ? `${(live.hit_ratio * 100).toFixed(1)}%` : '—',
                sub: 'cache efficiency',
                icon: TrendingUp,
                color: 'border-green-500/20 bg-green-500/10 text-green-400',
              },
              {
                label: 'P50 Latency',
                value: live ? fmtLatency(live.p50_latency_us) : '—',
                sub: live ? `P99 ${fmtLatency(live.p99_latency_us)}` : 'no data',
                icon: Clock,
                color: 'border-amber-500/20 bg-amber-500/10 text-amber-400',
              },
              {
                label: 'Memory',
                value: live ? fmtBytes(live.current_memory) : '—',
                sub: live ? `${fmtNum(live.current_keys)} keys` : 'no data',
                icon: Zap,
                color: 'border-accent/20 bg-accent/10 text-accent',
              },
            ].map((s) => (
              <div key={s.label} className="card-soft flex items-start gap-4 rounded-2xl p-5">
                <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-widest text-text-dim">{s.label}</p>
                  <p className="text-2xl font-black text-text-main">{s.value}</p>
                  <p className="mt-0.5 truncate text-xs text-text-dim">{s.sub}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Lower Section ─────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

          {/* Recent Tenants / Activity */}
          <div className="lg:col-span-2">
            <h3 className="mb-4 text-lg font-bold text-text-main">Your Tenants</h3>
            <div className="card-soft overflow-hidden rounded-2xl">
              {tenantsLoading ? (
                <div className="flex h-40 items-center justify-center">
                  <Loader2 className="h-5 w-5 animate-spin text-text-dim" />
                </div>
              ) : !tenantsData?.tenants?.length ? (
                <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-surface-border bg-surface text-text-dim">
                    <Database className="h-6 w-6" />
                  </div>
                  <p className="font-semibold text-text-main">No tenants yet</p>
                  <p className="text-sm text-text-dim">Create your first cache tenant to get started.</p>
                  <Link
                    to="/dashboard/instances"
                    className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white hover:bg-primary/90"
                  >
                    <Plus className="h-4 w-4" /> Create Tenant
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-surface-border">
                  {tenantsData.tenants.map((t) => (
                    <div key={t.id} className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-surface/50">
                      <div className="flex items-center gap-4">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-surface-border bg-surface text-text-dim">
                          <Database className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-text-main">{t.name}</p>
                          <p className="font-mono text-xs text-text-dim">{t.id.slice(0, 16)}…</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          t.status === 'active'
                            ? 'border border-green-500/20 bg-green-500/10 text-green-400'
                            : 'border border-surface-border bg-surface text-text-dim'
                        }`}>
                          {t.status}
                        </span>
                        <span className="text-xs text-text-dim">{timeAgo(t.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div>
            <h3 className="mb-4 text-lg font-bold text-text-main">Quick Actions</h3>
            <div className="grid grid-cols-2 gap-3">
              {[
                { to: '/dashboard/instances', icon: Database, label: 'Tenants', color: 'text-primary' },
                { to: '/dashboard/apikeys', icon: Key, label: 'API Keys', color: 'text-accent' },
                { to: '/dashboard/metrics', icon: Activity, label: 'Metrics', color: 'text-green-400' },
                { to: '/dashboard/settings', icon: Settings, label: 'Settings', color: 'text-amber-400' },
              ].map((a) => (
                <Link
                  key={a.to}
                  to={a.to}
                  className="card-soft hover:border-primary/30 flex flex-col items-center justify-center gap-2 rounded-2xl p-5 text-center transition-all hover:shadow-md"
                >
                  <a.icon className={`h-6 w-6 ${a.color}`} />
                  <span className="text-sm font-bold text-text-main">{a.label}</span>
                </Link>
              ))}
            </div>

            {/* Errors alert */}
            {live && live.error_ops > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-4">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-red-400" />
                <div>
                  <p className="text-sm font-bold text-red-400">Errors detected</p>
                  <p className="text-xs text-text-dim">{fmtNum(live.error_ops)} error ops since last reset</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
