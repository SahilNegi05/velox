import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import {
  Search, RefreshCw, Key, Clock, Database,
  ChevronRight, Eye, EyeOff, Loader2, AlertCircle,
} from 'lucide-react';
import { cacheApi, tenantApi } from '../../api/client';
import type { CacheKey, CacheKeyDetail } from '../../api/client';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtTTL(ms: number) {
  if (ms < 0) return ms === -1 ? '∞ no expiry' : 'expired';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3_600_000) return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}

const TYPE_COLOR: Record<string, string> = {
  string: 'bg-violet-500/20 text-violet-300',
  list:   'bg-blue-500/20 text-blue-300',
  hash:   'bg-amber-500/20 text-amber-300',
  set:    'bg-emerald-500/20 text-emerald-300',
  zset:   'bg-pink-500/20 text-pink-300',
};

function TypeBadge({ type }: { type: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${TYPE_COLOR[type] ?? 'bg-zinc-700 text-zinc-300'}`}>
      {type}
    </span>
  );
}

function TTLBadge({ ms }: { ms: number }) {
  const isExpiring = ms > 0 && ms < 30_000;
  return (
    <span className={`flex items-center gap-1 text-xs ${isExpiring ? 'text-amber-400' : 'text-zinc-400'}`}>
      <Clock size={11} />
      {fmtTTL(ms)}
    </span>
  );
}

// ─── Key Detail Drawer ────────────────────────────────────────────────────────

function KeyDetailDrawer({
  tenantId, apiKey, keyName, onClose,
}: { tenantId: string; apiKey: string; keyName: string; onClose: () => void }) {
  const [showValue, setShowValue] = useState(false);

  const { data, isLoading, error } = useQuery<CacheKeyDetail>({
    queryKey: ['cache-key', tenantId, keyName],
    queryFn: () => cacheApi.getKey(tenantId, apiKey, keyName),
    enabled: !!keyName,
    staleTime: 5_000,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end" onClick={onClose}>
      <div
        className="relative h-full w-full max-w-md overflow-y-auto bg-[#0f0f15] border-l border-white/10 shadow-2xl p-6"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-widest text-text-dim mb-1">Cache Key</p>
            <h2 className="break-all font-mono text-sm text-white">{keyName}</h2>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-white mt-1 shrink-0">✕</button>
        </div>

        {isLoading && (
          <div className="flex items-center gap-2 text-zinc-400">
            <Loader2 size={16} className="animate-spin" />
            <span className="text-sm">Fetching…</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-red-300 text-sm">
            {(error as Error).message}
          </div>
        )}

        {data && (
          <div className="space-y-4">
            {/* Meta row */}
            <div className="flex gap-3 flex-wrap">
              <TypeBadge type={data.type} />
              <TTLBadge ms={data.ttl_ms} />
            </div>

            {/* Value */}
            <div className="rounded-xl bg-white/5 border border-white/10 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-widest text-text-dim">Value</p>
                <button
                  onClick={() => setShowValue(v => !v)}
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                >
                  {showValue ? <EyeOff size={13} /> : <Eye size={13} />}
                  {showValue ? 'Hide' : 'Show'}
                </button>
              </div>
              {showValue ? (
                <pre className="max-h-64 overflow-auto break-all whitespace-pre-wrap font-mono text-xs text-emerald-300">
                  {data.value}
                </pre>
              ) : (
                <p className="font-mono text-xs text-zinc-500">●●●●●●●●●●●●●●●●</p>
              )}
            </div>

            {/* Raw info */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Type',   value: data.type },
                { label: 'TTL',    value: fmtTTL(data.ttl_ms) },
                { label: 'Key',    value: data.key },
                { label: 'Length', value: `${data.value.length} chars` },
              ].map(({ label, value }) => (
                <div key={label} className="rounded-lg bg-white/5 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-text-dim mb-0.5">{label}</p>
                  <p className="font-mono text-xs text-white break-all">{value}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/Select';

// ─── Main Page ────────────────────────────────────────────────────────────────

export function CacheBrowserPage() {
  const [selectedTenant, setSelectedTenant] = useState('');
  const [apiKey, setApiKey]         = useState('');
  const [pattern, setPattern]       = useState('*');
  const [inputPattern, setInputPattern] = useState('*');
  const [selectedKey, setSelectedKey]   = useState<string | null>(null);
  const [showApiKey, setShowApiKey]     = useState(false);
  const [searched, setSearched]         = useState(false);

  // Load tenant list.
  const { data: tenantsData } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.listTenants(),
    staleTime: 30_000,
  });
  const tenants = tenantsData?.tenants ?? [];

  // Fetch keys whenever the user clicks "Search".
  const {
    data, isLoading, error, refetch, isFetching,
  } = useQuery({
    queryKey: ['cache-keys', selectedTenant, pattern, apiKey],
    queryFn: () => cacheApi.listKeys(selectedTenant, apiKey, pattern),
    enabled: searched && !!selectedTenant && !!apiKey,
    staleTime: 10_000,
  });

  const keys: CacheKey[] = data?.keys ?? [];

  const handleSearch = () => {
    setPattern(inputPattern || '*');
    setSearched(true);
    setTimeout(() => refetch(), 0);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 p-6 max-w-5xl mx-auto">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Database size={22} className="text-violet-400" />
            Cache Browser
          </h1>
          <p className="mt-1 text-sm text-text-dim">
            Inspect live keys stored in your tenant's cache in real time.
          </p>
        </div>

        {/* Config Panel */}
        <div className="card-soft rounded-2xl border border-white/10 p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Tenant */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-text-dim">
                Tenant
              </label>
              <Select
                value={selectedTenant}
                onValueChange={id => { setSelectedTenant(id); setSearched(false); }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a tenant…" />
                </SelectTrigger>
                <SelectContent>
                  {tenants.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* API Key */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-widest text-text-dim">
                API Key (bjar_…)
              </label>
              <div className="relative">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder="bjar_…"
                  className="w-full rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 pr-10 text-sm text-white placeholder-zinc-600 focus:border-violet-500 focus:outline-none font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>
          </div>

          {/* Pattern + Search */}
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={inputPattern}
                onChange={e => setInputPattern(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSearch()}
                placeholder="Key pattern, e.g. user:* or *"
                className="w-full rounded-xl bg-white/5 border border-white/10 pl-9 pr-4 py-2.5 text-sm text-white placeholder-zinc-600 focus:border-violet-500 focus:outline-none"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={!selectedTenant || !apiKey || isFetching}
              className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-40 transition-colors"
            >
              {isFetching ? <Loader2 size={15} className="animate-spin" /> : <Search size={15} />}
              Search
            </button>
            {searched && (
              <button
                onClick={() => refetch()}
                title="Refresh"
                className="rounded-xl border border-white/10 p-2.5 text-zinc-400 hover:text-white hover:border-white/20 transition-colors"
              >
                <RefreshCw size={15} className={isFetching ? 'animate-spin' : ''} />
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-red-300 text-sm">
            <AlertCircle size={16} className="shrink-0" />
            {(error as Error).message}
          </div>
        )}

        {/* Results */}
        {searched && !isLoading && !error && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-sm text-text-dim">
                {keys.length === 0
                  ? 'No keys matched the pattern.'
                  : `${keys.length} key${keys.length !== 1 ? 's' : ''} matched`}
                {data?.count === 200 && ' (limit 200 — refine pattern to see more)'}
              </p>
            </div>

            {keys.length > 0 && (
              <div className="card-soft rounded-2xl border border-white/10 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/5">
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-widest text-text-dim">Key</th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-widest text-text-dim">Type</th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-widest text-text-dim">TTL</th>
                      <th className="px-4 py-3 w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {keys.map((k, i) => (
                      <tr
                        key={k.key}
                        onClick={() => setSelectedKey(k.key)}
                        className={`
                          cursor-pointer border-b border-white/5 last:border-0
                          hover:bg-violet-500/10 transition-colors
                          ${i % 2 === 0 ? '' : 'bg-white/[0.02]'}
                        `}
                      >
                        <td className="px-4 py-3 font-mono text-xs text-white break-all max-w-xs">
                          <span className="flex items-center gap-2">
                            <Key size={12} className="text-violet-400 shrink-0" />
                            {k.key}
                          </span>
                        </td>
                        <td className="px-4 py-3"><TypeBadge type={k.type} /></td>
                        <td className="px-4 py-3"><TTLBadge ms={k.ttl_ms} /></td>
                        <td className="px-4 py-3 text-zinc-600 hover:text-white">
                          <ChevronRight size={14} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {isLoading && (
          <div className="flex items-center justify-center gap-2 py-16 text-zinc-500">
            <Loader2 size={18} className="animate-spin" />
            <span>Loading keys…</span>
          </div>
        )}
      </div>

      {/* Detail Drawer */}
      {selectedKey && (
        <KeyDetailDrawer
          tenantId={selectedTenant}
          apiKey={apiKey}
          keyName={selectedKey}
          onClose={() => setSelectedKey(null)}
        />
      )}
    </DashboardLayout>
  );
}
