import { useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button } from '../../components/ui/Button';
import { IconButton } from '../../components/ui/IconButton';

import { Check, Trash2 } from 'lucide-react';

export default function Settings() {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaving(true);
    setSaved(false);
    window.setTimeout(() => {
      setSaving(false);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    }, 800);
  };

  return (
    <DashboardLayout>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-text-main">Account Settings</h2>
        <p className="text-text-dim">Manage your team and billing preferences</p>
      </div>

      <div className="grid max-w-3xl gap-8">
        <div className="card-soft p-8">
          <h3 className="mb-6 text-lg font-bold text-text-main">Profile Information</h3>
          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-bold text-text-dim">Email Address</label>
              <input
                type="email"
                disabled
                value="user@example.com"
                className="w-full cursor-not-allowed rounded-xl border border-surface-border bg-background-app px-4 py-3 text-text-main"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-bold text-text-dim">Display Name</label>
              <input
                type="text"
                placeholder="John Doe"
                className="focus:ring-primary/20 w-full rounded-xl border border-surface-border bg-surface px-4 py-3 text-text-main outline-none transition-colors duration-200 focus:border-primary focus:ring-2"
              />
            </div>
            <div className="flex items-center gap-3 pt-2">
              <Button
                type="button"
                onClick={handleSave}
                isLoading={saving}
                className="rounded-xl bg-dark px-6 py-3 font-bold text-white"
              >
                {saved ? (
                  <>
                    <Check className="h-4 w-4 text-green-400" strokeWidth={2.5} />
                    Saved
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
              {saved && !saving && (
                <span className="text-sm font-medium text-green-600 motion-safe:animate-pulse">
                  All set.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="card-soft border-red-500/20 p-8">
          <h3 className="mb-2 text-lg font-bold text-red-500">Danger Zone</h3>
          <p className="mb-6 text-sm text-text-dim">
            Once you delete your account, there is no going back. Please be certain.
          </p>
          <IconButton
            type="button"
            label="Permanently delete your account and data"
            variant="danger"
            side="top"
            className="inline-flex items-center gap-2 border-red-500/20 bg-red-500/10 px-5 py-3 font-bold text-red-500 hover:bg-red-500 hover:text-white"
            onClick={() => window.alert('Contact support to delete your hosted account.')}
          >
            <Trash2 className="h-4 w-4 shrink-0" />
            Delete Account
          </IconButton>
        </div>
      </div>
    </DashboardLayout>
  );
}
