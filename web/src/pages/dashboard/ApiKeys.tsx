import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Key, Plus, Trash2, Eye, EyeOff, X, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { CopyButton } from '../../components/ui/CopyButton';
import { IconButton } from '../../components/ui/IconButton';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/Select';
import { apiKeyApi, tenantApi } from '../../api/client';
import type { ApiKey, CreateApiKeyResponse } from '../../api/client';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatRelative(iso: string | null) {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ─── Create Key Modal ─────────────────────────────────────────────────────────

interface CreateKeyModalProps {
  tenantId: string;
  onClose: () => void;
  onCreated: (result: CreateApiKeyResponse) => void;
}

function CreateKeyModal({ tenantId, onClose, onCreated }: CreateKeyModalProps) {
  const [name, setName] = useState('');
  const [expiry, setExpiry] = useState<string>('never');
  const qc = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    mutationFn: () => {
      const days =
        expiry === '30' ? 30 : expiry === '90' ? 90 : expiry === '365' ? 365 : null;
      return apiKeyApi.create(tenantId, name, days ?? undefined);
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['api-keys', tenantId] });
      onCreated(data);
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-surface-border bg-background-app p-7 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-text-dim transition-colors hover:bg-surface hover:text-text-main"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-surface-border bg-surface text-primary">
            <Key className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-main">Create Secret Key</h3>
            <p className="text-sm text-text-dim">Give this key a descriptive name</p>
          </div>
        </div>

        <div className="mb-5 flex flex-col gap-2">
          <Label htmlFor="key-name">Key Name</Label>
          <Input
            id="key-name"
            placeholder="e.g. Production Backend"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && name.trim() && mutate()}
            autoFocus
          />
        </div>

        <div className="mb-5 flex flex-col gap-2">
          <Label htmlFor="key-expiry">Expiry</Label>
          <Select
            value={expiry}
            onValueChange={setExpiry}
          >
            <SelectTrigger id="key-expiry">
              <SelectValue placeholder="Select expiry..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="never">Never</SelectItem>
              <SelectItem value="30">30 days</SelectItem>
              <SelectItem value="90">90 days</SelectItem>
              <SelectItem value="365">365 days</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {error && (
          <p className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {(error as Error).message}
          </p>
        )}

        <div className="flex gap-3">
          <Button
            onClick={onClose}
            className="flex-1 rounded-xl border border-surface-border bg-surface py-2.5 font-semibold text-text-main hover:bg-surface/80"
          >
            Cancel
          </Button>
          <Button
            onClick={() => mutate()}
            disabled={!name.trim() || isPending}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 font-bold text-white hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isPending ? 'Creating…' : 'Create Key'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── New Key Display Modal ────────────────────────────────────────────────────

interface NewKeyDisplayProps {
  result: CreateApiKeyResponse;
  onClose: () => void;
}

function NewKeyDisplay({ result, onClose }: NewKeyDisplayProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-lg rounded-2xl border border-surface-border bg-background-app p-7 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-green-500/20 bg-green-500/10 text-green-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-main">Key Created — "{result.name}"</h3>
            <p className="text-sm text-red-400">Copy it now. It will never be shown again.</p>
          </div>
        </div>

        <div className="mb-2 flex items-center gap-2 rounded-xl border border-surface-border bg-surface/60 p-3">
          <code className="flex-1 break-all font-mono text-sm text-text-main">
            {revealed ? result.key : result.key.slice(0, 12) + '•'.repeat(32)}
          </code>
          <button
            onClick={() => setRevealed((v) => !v)}
            className="flex-shrink-0 rounded p-1.5 text-text-dim transition-colors hover:text-text-main"
            aria-label={revealed ? 'Hide key' : 'Reveal key'}
          >
            {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <CopyButton text={result.key} label="Copy key" copiedLabel="Copied!" />
        </div>

        <p className="mb-6 text-xs text-text-dim">
          Prefix: <code className="font-mono text-text-main">{result.prefix}</code>
        </p>

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
            <p className="text-sm leading-relaxed text-amber-300">
              This key grants full API access to your tenant. Store it in a secrets manager (e.g.
              Vault, AWS Secrets Manager). Never commit it to source control.
            </p>
          </div>
        </div>

        <Button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-text-main py-2.5 font-bold text-background-app hover:opacity-90"
        >
          Done, I've saved it
        </Button>
      </div>
    </div>
  );
}

// ─── Revoke Confirm Modal ─────────────────────────────────────────────────────

interface RevokeConfirmProps {
  apiKey: ApiKey;
  tenantId: string;
  onClose: () => void;
}

function RevokeConfirm({ apiKey, tenantId, onClose }: RevokeConfirmProps) {
  const qc = useQueryClient();
  const { mutate, isPending } = useMutation({
    mutationFn: () => apiKeyApi.revoke(tenantId, apiKey.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['api-keys', tenantId] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-2xl border border-surface-border bg-background-app p-7 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-400">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-main">Revoke Key?</h3>
            <p className="text-sm text-text-dim">This action is immediate and irreversible</p>
          </div>
        </div>

        <p className="mb-6 text-sm leading-relaxed text-text-dim">
          The key{' '}
          <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-text-main">
            {apiKey.prefix}…
          </code>{' '}
          (<strong className="text-text-main">{apiKey.name}</strong>) will stop working instantly.
          Any service using it will lose access.
        </p>

        <div className="flex gap-3">
          <Button
            onClick={onClose}
            className="flex-1 rounded-xl border border-surface-border bg-surface py-2.5 font-semibold text-text-main hover:bg-surface/80"
          >
            Cancel
          </Button>
          <Button
            onClick={() => mutate()}
            disabled={isPending}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 font-bold text-white hover:bg-red-600 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {isPending ? 'Revoking…' : 'Revoke Key'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ApiKeys() {
  const [showCreate, setShowCreate] = useState(false);
  const [newKey, setNewKey] = useState<CreateApiKeyResponse | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);

  // Fetch the first tenant for the logged-in user
  const { data: tenantsData, isLoading: tenantsLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.listTenants(),
  });

  const tenantId = tenantsData?.tenants?.[0]?.id ?? '';

  const {
    data: keysData,
    isLoading: keysLoading,
    error: keysError,
  } = useQuery({
    queryKey: ['api-keys', tenantId],
    queryFn: () => apiKeyApi.list(tenantId),
    enabled: !!tenantId,
  });

  const isLoading = tenantsLoading || keysLoading;
  const keys = keysData?.api_keys?.filter((k) => !k.revoked_at) ?? [];

  return (
    <DashboardLayout>
      {/* Header */}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="mb-1 text-2xl font-bold text-text-main">API Tokens</h2>
          <p className="text-sm text-text-dim">
            Manage secret keys for programmatic access to the control plane
          </p>
        </div>
        <Button
          onClick={() => setShowCreate(true)}
          disabled={!tenantId}
          className="flex items-center gap-2 rounded-xl bg-text-main px-5 py-2.5 font-bold text-background-app shadow-sm hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> Create Secret Key
        </Button>
      </div>

      {/* Table */}
      <div className="card-soft border-surface-border/80 overflow-hidden rounded-2xl shadow-sm">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-surface/40 border-b border-surface-border text-xs font-bold uppercase tracking-widest text-text-dim">
              <th className="px-6 py-4">Name</th>
              <th className="px-6 py-4">Secret Key</th>
              <th className="px-6 py-4">Created</th>
              <th className="px-6 py-4">Expires</th>
              <th className="px-6 py-4">Last Used</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-border">
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-6 py-16 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-text-dim" />
                  <p className="mt-3 text-sm text-text-dim">Loading keys…</p>
                </td>
              </tr>
            )}

            {!isLoading && keysError && (
              <tr>
                <td colSpan={6} className="px-6 py-16 text-center">
                  <p className="text-sm text-red-400">{(keysError as Error).message}</p>
                </td>
              </tr>
            )}

            {!isLoading && !keysError && keys.length === 0 && (
              <tr>
                <td colSpan={6} className="px-6 py-16 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-surface-border bg-surface text-text-dim">
                    <Key className="h-5 w-5" />
                  </div>
                  <p className="font-semibold text-text-main">No API keys yet</p>
                  <p className="mt-1 text-sm text-text-dim">
                    Click "Create Secret Key" to generate your first key.
                  </p>
                </td>
              </tr>
            )}

            {keys.map((key) => (
              <tr key={key.id} className="group transition-colors hover:bg-surface/60">
                <td className="flex items-center gap-3 px-6 py-5 font-semibold text-text-main">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-surface-border bg-surface text-text-dim">
                    <Key className="h-4 w-4" />
                  </div>
                  {key.name}
                </td>
                <td className="px-6 py-5">
                  <div className="flex items-center gap-2">
                    <code className="rounded border border-surface-border bg-background-app px-2.5 py-1 font-mono text-sm tracking-tight text-text-main">
                      {key.prefix}••••••••••••
                    </code>
                  </div>
                </td>
                <td className="px-6 py-5 text-sm text-text-dim">{formatDate(key.created_at)}</td>
                <td className="px-6 py-5 text-sm text-text-dim">
                  {key.expires_at ? formatDate(key.expires_at) : '—'}
                </td>
                <td className="px-6 py-5 font-mono text-sm text-text-dim">
                  {formatRelative(key.last_used_at)}
                </td>
                <td className="px-6 py-5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <CopyButton
                      text={key.prefix}
                      label="Copy prefix"
                      copiedLabel="Copied"
                      className="border border-surface-border bg-surface shadow-sm"
                    />
                    <IconButton
                      type="button"
                      label="Revoke key"
                      variant="danger"
                      onClick={() => setRevokeTarget(key)}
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

      {/* Modals */}
      {showCreate && tenantId && (
        <CreateKeyModal
          tenantId={tenantId}
          onClose={() => setShowCreate(false)}
          onCreated={(result) => {
            setShowCreate(false);
            setNewKey(result);
          }}
        />
      )}

      {newKey && <NewKeyDisplay result={newKey} onClose={() => setNewKey(null)} />}

      {revokeTarget && tenantId && (
        <RevokeConfirm
          apiKey={revokeTarget}
          tenantId={tenantId}
          onClose={() => setRevokeTarget(null)}
        />
      )}
    </DashboardLayout>
  );
}
