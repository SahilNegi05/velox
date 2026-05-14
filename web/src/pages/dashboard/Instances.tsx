import { useEffect, useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Database, Plus, Terminal, X, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { tenantApi, type Tenant } from '../../api/client';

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
    tenantApi.listTenants()
      .then(res => setInstances(res.tenants || []))
      .catch(err => console.error("Failed to load instances:", err))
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
    } catch (err: any) {
      setError(err.message || 'Failed to create instance');
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-text-main mb-1">Cache Deployments</h2>
          <p className="text-text-dim text-sm">Manage your isolated multi-tenant Redis environments</p>
        </div>
        <Button 
          onClick={() => setShowModal(true)}
          className="bg-primary text-white hover:bg-primary-hover font-bold rounded-xl px-5 py-2.5 flex items-center gap-2 shadow-[0_0_15px_rgba(184,164,255,0.4)]"
        >
          <Plus className="w-4 h-4" /> New Deployment
        </Button>
      </div>

      <div className="grid gap-6">
        {loading ? (
          <div className="text-text-dim text-center py-10">Loading deployments...</div>
        ) : instances.length === 0 ? (
          <div className="text-text-dim text-center py-10">No instances found. Create one to get started.</div>
        ) : instances.map((instance, i) => {
          // The API doesn't return region/memory yet, so we mock them for UI purposes
          const region = 'US East (N. Virginia)';
          const memory = '0MB';
          const maxMemory = '25MB';
          const percentage = 0;
          const color = instance.status === 'active' ? 'text-primary' : 'text-text-dim';

          return (
          <div key={instance.id} className="card-soft p-6 flex flex-col gap-6 group hover:border-primary/30 transition-all shadow-sm hover:shadow-md rounded-2xl">
            
            {/* Top row: Identity and Status */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl bg-surface border border-surface-border flex items-center justify-center ${color} shadow-inner`}>
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="font-bold text-lg text-text-main">{instance.name}</h3>
                    <span className="px-2 py-0.5 rounded border border-green-500/20 bg-green-500/10 text-green-500 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span> {instance.status}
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
              <div className="flex flex-col md:items-end gap-1.5 w-full md:w-48 bg-surface/50 p-3 rounded-lg border border-surface-border/50">
                <div className="flex justify-between w-full text-xs font-semibold text-text-main">
                  <span>RAM</span>
                  <span className="font-mono">{memory} <span className="text-text-dim font-sans">/ {maxMemory}</span></span>
                </div>
                <div className="w-full h-1.5 bg-surface-border rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${percentage}%` }}></div>
                </div>
              </div>
            </div>

            {/* Bottom Row: Terminal Connection */}
            <div className="bg-[#0A0A10] border border-white/10 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Terminal className="w-4 h-4 text-primary ml-1" />
                <code className="font-mono text-sm text-white/80">redis-cli -h {instance.name}.go-cache.cloud -p 6379 -a sk_live_...</code>
              </div>
              <button className="text-xs font-bold text-white/60 hover:text-white px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg transition-colors border border-white/5">
                Copy String
              </button>
            </div>

          </div>
        )})}
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-background-app border border-surface-border rounded-3xl w-full max-w-md p-6 shadow-2xl relative">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 text-text-dim hover:text-text-main transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            
            <h3 className="text-2xl font-bold text-text-main mb-2">New Deployment</h3>
            <p className="text-text-dim text-sm mb-6">Create a new isolated Redis cluster.</p>
            
            <form onSubmit={handleCreate} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-text-dim mb-2">Instance Name</label>
                <input 
                  type="text" 
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. prod-cache-us" 
                  className="w-full bg-surface border border-surface-border rounded-xl px-4 py-3 text-text-main focus:border-primary outline-none transition-colors placeholder:text-text-dim/50" 
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-text-dim mb-2">Plan</label>
                <select 
                  value={newPlan}
                  onChange={(e) => setNewPlan(e.target.value as any)}
                  className="w-full bg-surface border border-surface-border rounded-xl px-4 py-3 text-text-main focus:border-primary outline-none transition-colors appearance-none"
                >
                  <option value="free">Free Tier (25MB)</option>
                  <option value="pro">Pro Tier (5GB)</option>
                  <option value="enterprise">Enterprise (Custom)</option>
                </select>
              </div>

              {error && <p className="text-red-500 text-sm font-semibold">{error}</p>}

              <div className="pt-2">
                <Button 
                  type="submit" 
                  disabled={creating}
                  className="w-full bg-primary text-white hover:bg-primary-hover font-bold rounded-xl px-6 py-3 flex items-center justify-center gap-2"
                >
                  {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Launch Instance'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
