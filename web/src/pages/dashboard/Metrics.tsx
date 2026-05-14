import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Activity, Zap, Database, ArrowDown, ArrowUp,
  Clock, TrendingUp, RefreshCw, Loader2,
} from 'lucide-react';
import { metricsApi, tenantApi } from '../../api/client';
import type { Granularity, MetricsHistoryRow } from '../../api/client';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtBytes(b: number) {
  if (b === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return `${(b / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function fmtLatency(us: number) {
  if (us < 1000) return `${us}µs`;
  return `${(us / 1000).toFixed(2)}ms`;
}

function fmtNum(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function bucketLabel(bucket: string, gran: Granularity) {
  const d = new Date(bucket);
  if (gran === 'hourly') return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (gran === 'daily')  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function granularityFromRange(range: string): Granularity {
  if (range === '7d' || range === '30d') return 'daily';
  if (range === '90d') return 'weekly';
  return 'hourly';
}

function rangeFromParam(range: string): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now);
  if (range === '1h')  from.setHours(now.getHours() - 1);
  if (range === '24h') from.setDate(now.getDate() - 1);
  if (range === '7d')  from.setDate(now.getDate() - 7);
  if (range === '30d') from.setDate(now.getDate() - 30);
  if (range === '90d') from.setDate(now.getDate() - 90);
  return { from: from.toISOString(), to: now.toISOString() };
}

// ─── Stat Card ────────────────────────────────────────────────────────────────

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  color: string;
}

function StatCard({ label, value, sub, icon: Icon, color }: StatCardProps) {
  return (
    <div className="card-soft flex items-start gap-4 rounded-2xl p-5">
      <div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border ${color}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="mb-0.5 text-sm font-medium text-text-dim">{label}</p>
        <p className="text-2xl font-bold text-text-main">{value}</p>
        {sub && <p className="mt-0.5 text-xs text-text-dim">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-surface-border bg-background-app p-3 shadow-xl">
      <p className="mb-2 text-xs font-bold text-text-dim">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2 text-sm">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-text-dim">{p.name}:</span>
          <span className="font-bold text-text-main">{fmtNum(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const RANGES = [
  { label: '1H', value: '1h' },
  { label: '24H', value: '24h' },
  { label: '7D', value: '7d' },
  { label: '30D', value: '30d' },
  { label: '90D', value: '90d' },
];

export default function Metrics() {
  const [range, setRange] = useState('24h');

  // ── Tenant resolution ────────────────────────────────────────────────────
  const { data: tenantsData } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.listTenants(),
  });
  const tenantId = tenantsData?.tenants?.[0]?.id ?? '';

  // ── Live snapshot (polls every 10s) ─────────────────────────────────────
  const { data: live, isLoading: liveLoading, dataUpdatedAt } = useQuery({
    queryKey: ['metrics-live', tenantId],
    queryFn: () => metricsApi.getLive(tenantId),
    enabled: !!tenantId,
    refetchInterval: 10_000,
  });

  // ── Historical data ──────────────────────────────────────────────────────
  const granularity = granularityFromRange(range);
  const { from, to } = rangeFromParam(range);

  const { data: history, isLoading: histLoading } = useQuery({
    queryKey: ['metrics-history', tenantId, range],
    queryFn: () => metricsApi.getHistory(tenantId, granularity, from, to),
    enabled: !!tenantId,
    staleTime: 60_000,
  });

  const rows: (MetricsHistoryRow & { label: string })[] =
    (history?.rows ?? []).map((r) => ({ ...r, label: bucketLabel(r.bucket, granularity) }));

  const lastUpdated = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '—';

  const isLoading = !tenantId || liveLoading;

  // ── Chart colors ─────────────────────────────────────────────────────────
  const C = {
    primary: '#9b8aff',
    accent:  '#00c4c4',
    red:     '#f87272',
    muted:   '#6b7280',
  };

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="mb-1 text-2xl font-bold text-text-main">Metrics Explorer</h2>
          <p className="flex items-center gap-1.5 text-sm text-text-dim">
            <RefreshCw className="h-3 w-3" /> Live · updated {lastUpdated}
          </p>
        </div>

        {/* Range selector */}
        <div className="flex items-center gap-1 rounded-xl border border-surface-border bg-surface p-1">
          {RANGES.map((r) => (
            <button
              key={r.value}
              onClick={() => setRange(r.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                range === r.value
                  ? 'bg-primary text-white shadow-sm'
                  : 'text-text-dim hover:text-text-main'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-text-dim" />
        </div>
      ) : (
        <>
          {/* ── KPI Cards ─────────────────────────────────────────────────── */}
          <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            <StatCard
              label="Cache Hit Rate"
              value={live ? `${(live.hit_ratio * 100).toFixed(1)}%` : '—'}
              sub="GET hit / (hit + miss)"
              icon={TrendingUp}
              color="border-green-500/20 bg-green-500/10 text-green-400"
            />
            <StatCard
              label="P50 Latency"
              value={live ? fmtLatency(live.p50_latency_us) : '—'}
              sub={live ? `P95 ${fmtLatency(live.p95_latency_us)} · P99 ${fmtLatency(live.p99_latency_us)}` : ''}
              icon={Clock}
              color="border-primary/20 bg-primary/10 text-primary"
            />
            <StatCard
              label="Active Keys"
              value={live ? fmtNum(live.current_keys) : '—'}
              sub={live ? `Peak: ${fmtNum(live.peak_keys)}` : ''}
              icon={Database}
              color="border-accent/20 bg-accent/10 text-accent"
            />
            <StatCard
              label="Memory Used"
              value={live ? fmtBytes(live.current_memory) : '—'}
              sub={live ? `Peak: ${fmtBytes(live.peak_memory)}` : ''}
              icon={Zap}
              color="border-amber-500/20 bg-amber-500/10 text-amber-400"
            />
          </div>

          {/* ── Live Op Counters ──────────────────────────────────────────── */}
          <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-5">
            {[
              { label: 'Total Ops', value: live?.total_ops ?? 0 },
              { label: 'GET',       value: live?.get_ops ?? 0 },
              { label: 'SET',       value: live?.set_ops ?? 0 },
              { label: 'DEL',       value: live?.del_ops ?? 0 },
              { label: 'Errors',    value: live?.error_ops ?? 0 },
            ].map((s) => (
              <div key={s.label} className="card-soft rounded-2xl p-4 text-center">
                <p className="text-xs font-bold uppercase tracking-widest text-text-dim">{s.label}</p>
                <p className="mt-1 text-2xl font-black text-text-main">{fmtNum(s.value)}</p>
              </div>
            ))}
          </div>

          {/* ── Network I/O ───────────────────────────────────────────────── */}
          <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="card-soft rounded-2xl p-5">
              <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-green-400">
                <ArrowDown className="h-4 w-4" /> Bytes Received (In)
              </div>
              <p className="text-3xl font-black text-text-main">{live ? fmtBytes(live.bytes_in) : '—'}</p>
            </div>
            <div className="card-soft rounded-2xl p-5">
              <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-primary">
                <ArrowUp className="h-4 w-4" /> Bytes Sent (Out)
              </div>
              <p className="text-3xl font-black text-text-main">{live ? fmtBytes(live.bytes_out) : '—'}</p>
            </div>
          </div>

          {/* ── Operations History Chart ──────────────────────────────────── */}
          <div className="card-soft mb-8 rounded-2xl p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-text-main">Operations Over Time</h3>
                <p className="text-sm text-text-dim">GET · SET · DEL · Errors</p>
              </div>
              {histLoading && <Loader2 className="h-4 w-4 animate-spin text-text-dim" />}
            </div>
            {rows.length === 0 ? (
              <div className="flex h-56 items-center justify-center">
                <div className="text-center">
                  <Activity className="mx-auto mb-2 h-8 w-8 text-surface-border" />
                  <p className="text-sm text-text-dim">No historical data yet for this range</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gGet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.primary} stopOpacity={0.3} />
                      <stop offset="95%" stopColor={C.primary} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gSet" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.accent} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={C.accent} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gErr" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={C.red} stopOpacity={0.25} />
                      <stop offset="95%" stopColor={C.red} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.muted, fontSize: 11 }} axisLine={false} tickLine={false} width={45} tickFormatter={fmtNum} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: C.muted }} />
                  <Area type="monotone" dataKey="hit_ops" name="GET hits" stroke={C.primary} fill="url(#gGet)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="miss_ops" name="Misses" stroke={C.accent} fill="url(#gSet)" strokeWidth={2} dot={false} />
                  <Area type="monotone" dataKey="error_ops" name="Errors" stroke={C.red} fill="url(#gErr)" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* ── Latency History Chart ─────────────────────────────────────── */}
          <div className="card-soft rounded-2xl p-6">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-text-main">Latency Percentiles</h3>
                <p className="text-sm text-text-dim">Average and P95 response time in µs</p>
              </div>
            </div>
            {rows.length === 0 ? (
              <div className="flex h-56 items-center justify-center">
                <div className="text-center">
                  <Clock className="mx-auto mb-2 h-8 w-8 text-surface-border" />
                  <p className="text-sm text-text-dim">No historical data yet for this range</p>
                </div>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={rows} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="label" tick={{ fill: C.muted, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.muted, fontSize: 11 }} axisLine={false} tickLine={false} width={50} tickFormatter={(v) => `${v}µs`} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '12px', color: C.muted }} />
                  <Bar dataKey="avg_latency_us" name="Avg latency (µs)" fill={C.primary} radius={[4, 4, 0, 0]} fillOpacity={0.85} />
                  <Bar dataKey="p95_latency_us" name="P95 latency (µs)" fill={C.accent} radius={[4, 4, 0, 0]} fillOpacity={0.7} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
