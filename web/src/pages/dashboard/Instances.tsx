import { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Database, Plus, Terminal, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CopyButton } from '../../components/ui/CopyButton';
import { IconButton } from '../../components/ui/IconButton';
import { tenantApi, type Tenant } from '../../api/client';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/Select';

export default function Instances() {
  const [instances, setInstances] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPlan, setNewPlan] = useState<'free' | 'pro' | 'enterprise'>('free');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const fetchInstances = () => {
    setLoading(true);
    tenantApi
      .listTenants()
      .then((res) => setInstances(res.tenants || []))
      .catch((err) => console.error('Failed to load instances:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchInstances();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Name is required');
      return;
    }
    setError('');
    setCreating(true);
    try {
      await tenantApi.createTenant({ name: newName, plan: newPlan });
      setShowModal(false);
      setNewName('');
      fetchInstances();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create instance';
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="mb-1 text-2xl font-bold text-text-main">Cache Deployments</h2>
          <p className="text-sm text-text-dim">
            Manage your isolated multi-tenant Redis environments
          </p>
        </div>
        <Button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-bold text-white shadow-[0_0_15px_rgba(184,164,255,0.4)] hover:bg-primary-hover"
        >
          <Plus className="h-4 w-4" /> New Deployment
        </Button>
      </div>

      <div className="grid gap-6">
        {loading ? (
          <div className="py-10 text-center text-text-dim">Loading deployments...</div>
        ) : instances.length === 0 ? (
          <div className="py-10 text-center text-text-dim">
            No instances found. Create one to get started.
          </div>
        ) : (
          instances.map((instance) => {
            // The API doesn't return region/memory yet, so we mock them for UI purposes
            const region = 'US East (N. Virginia)';
            const memory = '0MB';
            const maxMemory = '25MB';
            const percentage = 0;
            const color = instance.status === 'active' ? 'text-primary' : 'text-text-dim';

            return (
              <div
                key={instance.id}
                className="card-soft hover:border-primary/30 group flex flex-col gap-6 rounded-2xl p-6 shadow-sm transition-all hover:shadow-md"
              >
                {/* Top row: Identity and Status */}
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                  <div className="flex items-start gap-4">
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-xl border border-surface-border bg-surface ${color} shadow-inner`}
                    >
                      <Database className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center gap-3">
                        <h3 className="text-lg font-bold text-text-main">{instance.name}</h3>
                        <span className="flex items-center gap-1.5 rounded border border-green-500/20 bg-green-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-green-500">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500"></span>{' '}
                          {instance.status}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-sm">
                        <span className="text-text-dim">{region}</span>
                        <span className="text-surface-border">•</span>
                        <span className="font-mono text-xs text-text-dim">{instance.id}</span>
                      </div>
                    </div>
                  </div>

                  {/* Memory Usage Mini */}
                  <div className="bg-surface/50 border-surface-border/50 flex w-full flex-col gap-1.5 rounded-lg border p-3 md:w-48 md:items-end">
                    <div className="flex w-full justify-between text-xs font-semibold text-text-main">
                      <span>RAM</span>
                      <span className="font-mono">
                        {memory} <span className="font-sans text-text-dim">/ {maxMemory}</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-border">
                      <div className="h-full bg-primary" style={{ width: `${percentage}%` }}></div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Terminal Connection */}
                <div className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0A0A10] p-3 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-3">
                    <Terminal className="ml-1 h-4 w-4 shrink-0 text-primary" />
                    <code className="truncate font-mono text-sm text-white/80">
                      redis-cli -h {instance.name}.go-cache.cloud -p 6379 -a &lt;YOUR_API_KEY&gt;
                    </code>
                  </div>
                  <CopyButton
                    text={`redis-cli -h ${instance.name}.go-cache.cloud -p 6379 -a <YOUR_API_KEY>`}
                    label="Copy connection string"
                    copiedLabel="Copied!"
                    side="left"
                    className="shrink-0 border-white/10 bg-white/5 text-white/70 hover:border-white/25 hover:bg-white/10 hover:text-white"
                    iconClassName="text-current"
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-surface-border bg-background-app p-6 shadow-2xl">
            <div className="absolute right-4 top-4">
              <IconButton
                type="button"
                label="Close dialog"
                variant="ghost"
                onClick={() => setShowModal(false)}
                className="border-transparent p-2 text-text-dim hover:text-text-main"
              >
                <X className="h-5 w-5" />
              </IconButton>
            </div>

            <h3 className="mb-2 text-2xl font-bold text-text-main">New Deployment</h3>
            <p className="mb-6 text-sm text-text-dim">Create a new isolated Redis cluster.</p>

            <form onSubmit={handleCreate} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-bold text-text-dim">Instance Name</label>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. prod-cache-us"
                  className="placeholder:text-text-dim/50 w-full rounded-xl border border-surface-border bg-surface px-4 py-3 text-text-main outline-none transition-colors focus:border-primary"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold text-text-dim">Plan</label>
                <Select
                  value={newPlan}
                  onValueChange={(val) => setNewPlan(val as 'free' | 'pro' | 'enterprise')}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a plan..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="free">Free Tier (25MB)</SelectItem>
                    <SelectItem value="pro">Pro Tier (5GB)</SelectItem>
                    <SelectItem value="enterprise">Enterprise (Custom)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {error && <p className="text-sm font-semibold text-red-500">{error}</p>}

              <div className="pt-2">
                <Button
                  type="submit"
                  isLoading={creating}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 font-bold text-white hover:bg-primary-hover"
                >
                  Launch Instance
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
