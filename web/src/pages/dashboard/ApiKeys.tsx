import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Key, Copy, Plus, Trash2, Eye } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export default function ApiKeys() {
  const keys = [
    { name: 'Production API Key', prefix: 'sk_live_a1b2c3d4e5f6g7h8i9j0', created: 'Oct 12, 2026', lastUsed: '2 mins ago', active: true },
    { name: 'Developer Local Testing', prefix: 'sk_test_z9y8x7w6v5u4t3s2r1', created: 'Oct 20, 2026', lastUsed: 'Never', active: true },
  ];

  return (
    <DashboardLayout>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-2xl font-bold text-text-main mb-1">API Tokens</h2>
          <p className="text-text-dim text-sm">Manage secret keys for programmatic access to the control plane</p>
        </div>
        <Button className="bg-text-main text-background-app hover:opacity-90 font-bold rounded-xl px-5 py-2.5 flex items-center gap-2 shadow-sm">
          <Plus className="w-4 h-4" /> Create Secret Key
        </Button>
      </div>

      <div className="card-soft overflow-hidden rounded-2xl shadow-sm border-surface-border/80">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-surface-border bg-surface/40 text-text-dim text-xs font-bold uppercase tracking-widest">
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Secret Key</th>
              <th className="px-6 py-4">Created</th>
              <th className="px-6 py-4">Last Used</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {keys.map((key, i) => (
              <tr key={i} className="hover:bg-surface/60 transition-colors group">
                <td className="px-6 py-5 font-semibold text-text-main flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-surface border border-surface-border flex items-center justify-center text-text-dim">
                    <Key className="w-4 h-4" />
                  </div>
                  {key.name}
                </td>
                <td className="px-6 py-5">
                  <div className="flex items-center gap-2">
                    <code className="font-mono text-sm text-text-main bg-background-app border border-surface-border rounded px-2.5 py-1 tracking-tight">
                      {key.prefix.substring(0, 12)}••••••••••••
                    </code>
                    <button className="text-text-dim hover:text-text-main transition-colors p-1 opacity-0 group-hover:opacity-100">
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </td>
                <td className="px-6 py-5 text-sm text-text-dim">{key.created}</td>
                <td className="px-6 py-5 text-sm text-text-dim font-mono">{key.lastUsed}</td>
                <td className="px-6 py-5 text-right flex items-center justify-end gap-2">
                  <button className="p-2 text-text-dim hover:text-primary transition-colors bg-surface border border-surface-border rounded-lg shadow-sm hover:border-primary/30">
                    <Copy className="w-4 h-4" />
                  </button>
                  <button className="p-2 text-text-dim hover:text-white hover:bg-red-500 transition-colors bg-surface border border-surface-border rounded-lg shadow-sm hover:border-red-500/30">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
