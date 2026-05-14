import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Key, Plus, Trash2, Eye } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CopyButton } from '../../components/ui/CopyButton';
import { IconButton } from '../../components/ui/IconButton';

export default function ApiKeys() {
  const keys = [
    {
      name: 'Production API Key',
      prefix: 'sk_live_a1b2c3d4e5f6g7h8i9j0',
      created: 'Oct 12, 2026',
      lastUsed: '2 mins ago',
      active: true,
    },
    {
      name: 'Developer Local Testing',
      prefix: 'sk_test_z9y8x7w6v5u4t3s2r1',
      created: 'Oct 20, 2026',
      lastUsed: 'Never',
      active: true,
    },
  ];

  return (
    <DashboardLayout>
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="mb-1 text-2xl font-bold text-text-main">API Tokens</h2>
          <p className="text-sm text-text-dim">
            Manage secret keys for programmatic access to the control plane
          </p>
        </div>
        <Button className="flex items-center gap-2 rounded-xl bg-text-main px-5 py-2.5 font-bold text-background-app shadow-sm hover:opacity-90">
          <Plus className="h-4 w-4" /> Create Secret Key
        </Button>
      </div>

      <div className="card-soft border-surface-border/80 overflow-hidden rounded-2xl shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-surface/40 border-b border-surface-border text-xs font-bold uppercase tracking-widest text-text-dim">
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Secret Key</th>
              <th className="px-6 py-4">Created</th>
              <th className="px-6 py-4">Last Used</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {keys.map((key) => (
              <tr key={key.prefix} className="hover:bg-surface/60 group transition-colors">
                <td className="flex items-center gap-3 px-6 py-5 font-semibold text-text-main">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-surface text-text-dim">
                    <Key className="h-4 w-4" />
                  </div>
                  {key.name}
                </td>
                <td className="px-6 py-5">
                  <div className="flex items-center gap-2">
                    <code className="rounded border border-surface-border bg-background-app px-2.5 py-1 font-mono text-sm tracking-tight text-text-main">
                      {key.prefix.substring(0, 12)}••••••••••••
                    </code>
                    <button
                      type="button"
                      className="rounded-md p-1 text-text-dim opacity-0 transition-all duration-200 hover:text-text-main group-hover:opacity-100"
                      aria-label="Key info"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                  </div>
                </td>
                <td className="px-6 py-5 text-sm text-text-dim">{key.created}</td>
                <td className="px-6 py-5 font-mono text-sm text-text-dim">{key.lastUsed}</td>
                <td className="px-6 py-5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <CopyButton
                      text={`${key.prefix.substring(0, 12)}… (masked — use dashboard to rotate if needed)`}
                      label="Copy masked prefix"
                      copiedLabel="Copied"
                      side="left"
                      className="border border-surface-border bg-surface shadow-sm"
                    />
                    <IconButton
                      type="button"
                      label="Revoke key"
                      variant="danger"
                      side="left"
                      className="shadow-sm"
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
