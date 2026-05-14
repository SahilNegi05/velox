import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { Button } from '../../components/ui/Button';

export default function Settings() {
  return (
    <DashboardLayout>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-text-main">Account Settings</h2>
        <p className="text-text-dim">Manage your team and billing preferences</p>
      </div>

      <div className="grid gap-8 max-w-3xl">
        <div className="card-soft p-8">
          <h3 className="text-lg font-bold text-text-main mb-6">Profile Information</h3>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-text-dim mb-2">Email Address</label>
              <input type="email" disabled value="user@example.com" className="w-full bg-background-app border border-surface-border rounded-xl px-4 py-3 text-text-main cursor-not-allowed" />
            </div>
            <div>
              <label className="block text-sm font-bold text-text-dim mb-2">Display Name</label>
              <input type="text" placeholder="John Doe" className="w-full bg-surface border border-surface-border rounded-xl px-4 py-3 text-text-main focus:border-primary outline-none" />
            </div>
            <Button className="bg-dark text-white font-bold rounded-xl px-6 py-3 mt-2">Save Changes</Button>
          </div>
        </div>

        <div className="card-soft p-8 border-red-500/20">
          <h3 className="text-lg font-bold text-red-500 mb-2">Danger Zone</h3>
          <p className="text-text-dim mb-6 text-sm">Once you delete your account, there is no going back. Please be certain.</p>
          <Button className="bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-colors font-bold rounded-xl px-6 py-3">
            Delete Account
          </Button>
        </div>
      </div>
    </DashboardLayout>
  );
}
