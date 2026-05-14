import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Label } from '../../components/ui/Label';
import {
  Check, Trash2, User, Building2, Shield, LogOut,
  Loader2, AlertTriangle, ChevronRight, X,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { tenantApi } from '../../api/client';
import type { CreateTenantPayload } from '../../api/client';
import { useNavigate } from 'react-router-dom';

// ─── Create Tenant Modal ──────────────────────────────────────────────────────

function CreateTenantModal({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<'free' | 'pro' | 'enterprise'>('free');
  const qc = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    mutationFn: () => tenantApi.createTenant({ name, plan } satisfies CreateTenantPayload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenants'] });
      onClose();
    },
  });

  const plans = [
    { id: 'free' as const, label: 'Free', sub: '10 MB memory · 1 tenant' },
    { id: 'pro' as const, label: 'Pro', sub: '1 GB memory · 10 tenants' },
    { id: 'enterprise' as const, label: 'Enterprise', sub: 'Unlimited · SLA guaranteed' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-surface-border bg-background-app p-7 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-text-dim hover:bg-surface hover:text-text-main"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-surface-border bg-surface text-primary">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-main">New Tenant</h3>
            <p className="text-sm text-text-dim">An isolated cache namespace</p>
          </div>
        </div>

        <div className="mb-4 flex flex-col gap-2">
          <Label htmlFor="tenant-name">Tenant Name</Label>
          <Input
            id="tenant-name"
            placeholder="e.g. production-cache"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </div>

        <div className="mb-5">
          <Label className="mb-2 block">Plan</Label>
          <div className="grid gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                onClick={() => setPlan(p.id)}
                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
                  plan === p.id
                    ? 'border-primary bg-primary/10 text-text-main'
                    : 'border-surface-border bg-surface text-text-dim hover:border-primary/40'
                }`}
              >
                <span>
                  <span className="font-bold text-text-main">{p.label}</span>
                  <span className="ml-2 text-xs text-text-dim">{p.sub}</span>
                </span>
                {plan === p.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
          </div>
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
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-2.5 font-bold text-white hover:bg-primary/90 disabled:opacity-50"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Building2 className="h-4 w-4" />}
            {isPending ? 'Creating…' : 'Create Tenant'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Delete Tenant Modal ──────────────────────────────────────────────────────

function DeleteTenantModal({
  tenantId,
  tenantName,
  onClose,
}: {
  tenantId: string;
  tenantName: string;
  onClose: () => void;
}) {
  const [confirm, setConfirm] = useState('');
  const qc = useQueryClient();

  const { mutate, isPending } = useMutation({
    mutationFn: () => tenantApi.deleteTenant(tenantId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenants'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-2xl border border-red-500/30 bg-background-app p-7 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-400">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-text-main">Delete Tenant?</h3>
            <p className="text-sm text-red-400">This cannot be undone</p>
          </div>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-text-dim">
          Type <strong className="text-text-main">{tenantName}</strong> to confirm deletion of this
          tenant and all its data, API keys, and metrics.
        </p>

        <Input
          placeholder={tenantName}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="mb-5"
        />

        <div className="flex gap-3">
          <Button
            onClick={onClose}
            className="flex-1 rounded-xl border border-surface-border bg-surface py-2.5 font-semibold text-text-main"
          >
            Cancel
          </Button>
          <Button
            onClick={() => mutate()}
            disabled={confirm !== tenantName || isPending}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 py-2.5 font-bold text-white hover:bg-red-600 disabled:opacity-40"
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            {isPending ? 'Deleting…' : 'Delete'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Section Wrapper ──────────────────────────────────────────────────────────

function Section({
  icon: Icon,
  title,
  subtitle,
  children,
  danger,
}: {
  icon: React.ElementType;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  danger?: boolean;
}) {
  return (
    <div
      className={`card-soft rounded-2xl p-7 ${danger ? 'border-red-500/20' : ''}`}
    >
      <div className="mb-6 flex items-center gap-3">
        <div
          className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
            danger
              ? 'border-red-500/20 bg-red-500/10 text-red-400'
              : 'border-surface-border bg-surface text-text-dim'
          }`}
        >
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h3 className={`font-bold ${danger ? 'text-red-400' : 'text-text-main'}`}>{title}</h3>
          {subtitle && <p className="text-sm text-text-dim">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  );
}

// ─── Main Settings Page ───────────────────────────────────────────────────────

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [showCreateTenant, setShowCreateTenant] = useState(false);
  const [deleteTenant, setDeleteTenant] = useState<{ id: string; name: string } | null>(null);

  // Tenants list
  const { data: tenantsData, isLoading: tenantsLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: () => tenantApi.listTenants(),
  });

  const handleLogout = async () => {
    await logout();
    qc.clear();
    navigate('/login');
  };

  return (
    <DashboardLayout>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-text-main">Account Settings</h2>
        <p className="text-text-dim">Manage your profile, tenants, and security</p>
      </div>

      <div className="grid max-w-3xl gap-6">

        {/* ── Profile ─────────────────────────────────────────────────────── */}
        <Section icon={User} title="Profile" subtitle="Your account identity">
          <div className="flex items-center gap-4 rounded-xl border border-surface-border bg-surface/60 px-4 py-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/20 text-sm font-black text-primary">
              {user?.email?.[0]?.toUpperCase() ?? '?'}
            </div>
            <div>
              <p className="font-semibold text-text-main">{user?.email ?? '—'}</p>
              <p className="text-xs text-text-dim">Email address · read-only</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-text-dim">
            To change your email, contact support. Password changes are not yet available via the dashboard.
          </p>
        </Section>

        {/* ── Tenants ─────────────────────────────────────────────────────── */}
        <Section icon={Building2} title="Tenants" subtitle="Isolated cache namespaces">
          {tenantsLoading ? (
            <div className="flex h-24 items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-text-dim" />
            </div>
          ) : (
            <div className="mb-4 flex flex-col gap-2">
              {tenantsData?.tenants?.length === 0 && (
                <p className="py-4 text-center text-sm text-text-dim">No tenants yet.</p>
              )}
              {tenantsData?.tenants?.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-surface-border bg-surface/40 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Building2 className="h-4 w-4 text-text-dim" />
                    <div>
                      <p className="font-semibold text-text-main">{t.name}</p>
                      <p className="font-mono text-xs text-text-dim">{t.id}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        t.status === 'active'
                          ? 'border border-green-500/20 bg-green-500/10 text-green-400'
                          : 'border border-surface-border text-text-dim'
                      }`}
                    >
                      {t.status}
                    </span>
                    <button
                      onClick={() => setDeleteTenant({ id: t.id, name: t.name })}
                      className="rounded-lg p-1.5 text-text-dim transition-colors hover:bg-red-500/10 hover:text-red-400"
                      aria-label="Delete tenant"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Button
            onClick={() => setShowCreateTenant(true)}
            className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-4 py-2.5 text-sm font-bold text-primary hover:bg-primary/20"
          >
            <Building2 className="h-4 w-4" /> Create New Tenant
          </Button>
        </Section>

        {/* ── Security ─────────────────────────────────────────────────────── */}
        <Section icon={Shield} title="Security" subtitle="Session and access management">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between rounded-xl border border-surface-border bg-surface/40 px-4 py-3.5">
              <div>
                <p className="font-semibold text-text-main">Current Session</p>
                <p className="text-sm text-text-dim">
                  Signed in as <span className="text-text-main">{user?.email}</span>
                </p>
              </div>
              <Button
                onClick={handleLogout}
                className="flex items-center gap-2 rounded-xl border border-surface-border bg-surface px-4 py-2 text-sm font-bold text-text-dim hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out
              </Button>
            </div>

            <a
              href="/dashboard/apikeys"
              className="flex items-center justify-between rounded-xl border border-surface-border bg-surface/40 px-4 py-3.5 transition-colors hover:bg-surface/70"
            >
              <div>
                <p className="font-semibold text-text-main">API Tokens</p>
                <p className="text-sm text-text-dim">Manage secret keys for programmatic access</p>
              </div>
              <ChevronRight className="h-4 w-4 text-text-dim" />
            </a>
          </div>
        </Section>

        {/* ── Danger Zone ──────────────────────────────────────────────────── */}
        <Section icon={AlertTriangle} title="Danger Zone" danger>
          <p className="mb-4 text-sm leading-relaxed text-text-dim">
            Account deletion permanently removes all tenants, API keys, metrics, and billing data.
            This action cannot be undone.
          </p>
          <Button
            type="button"
            onClick={() => window.alert('Please contact support@velox.dev to delete your account.')}
            className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-5 py-2.5 font-bold text-red-400 hover:bg-red-500 hover:text-white"
          >
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </Section>
      </div>

      {/* Modals */}
      {showCreateTenant && <CreateTenantModal onClose={() => setShowCreateTenant(false)} />}
      {deleteTenant && (
        <DeleteTenantModal
          tenantId={deleteTenant.id}
          tenantName={deleteTenant.name}
          onClose={() => setDeleteTenant(null)}
        />
      )}
    </DashboardLayout>
  );
}
