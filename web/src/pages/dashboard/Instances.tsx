import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Database, Plus, Terminal } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export default function Instances() {
  const instances = [
    { name: 'prod-cache-us', id: 'inst_3x92m2', region: 'US East (N. Virginia)', memory: '245MB', maxMemory: '5GB', percentage: 15, status: 'Active', color: 'text-secondary' },
    { name: 'dev-cache-eu', id: 'inst_8k1lm9', region: 'EU West (London)', memory: '45MB', maxMemory: '500MB', percentage: 9, status: 'Active', color: 'text-primary' },
  ];

  return (
    <DashboardLayout>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-text-main mb-1">Cache Deployments</h2>
          <p className="text-text-dim text-sm">Manage your isolated multi-tenant Redis environments</p>
        </div>
        <Button className="bg-primary text-white hover:bg-primary-hover font-bold rounded-xl px-5 py-2.5 flex items-center gap-2 shadow-[0_0_15px_rgba(184,164,255,0.4)]">
          <Plus className="w-4 h-4" /> New Deployment
        </Button>
      </div>

      <div className="grid gap-6">
        {instances.map((instance, i) => (
          <div key={i} className="card-soft p-6 flex flex-col gap-6 group hover:border-primary/30 transition-all shadow-sm hover:shadow-md rounded-2xl">
            
            {/* Top row: Identity and Status */}
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className={`w-12 h-12 rounded-xl bg-surface border border-surface-border flex items-center justify-center ${instance.color} shadow-inner`}>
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
                    <span className="text-text-dim">{instance.region}</span>
                    <span className="text-surface-border">•</span>
                    <span className="font-mono text-xs text-text-dim">{instance.id}</span>
                  </div>
                </div>
              </div>
              
              {/* Memory Usage Mini */}
              <div className="flex flex-col md:items-end gap-1.5 w-full md:w-48 bg-surface/50 p-3 rounded-lg border border-surface-border/50">
                <div className="flex justify-between w-full text-xs font-semibold text-text-main">
                  <span>RAM</span>
                  <span className="font-mono">{instance.memory} <span className="text-text-dim font-sans">/ {instance.maxMemory}</span></span>
                </div>
                <div className="w-full h-1.5 bg-surface-border rounded-full overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${instance.percentage}%` }}></div>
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
        ))}
      </div>
    </DashboardLayout>
  );
}
