import { Link } from 'react-router-dom';
import { Database, Zap, Cloud, Building2, Mail, Lock, LockKeyhole, Globe, ChevronDown, Info } from 'lucide-react';
import { Button } from './components/ui/Button';
import { APP_NAME, TECH_STACKS, DATA_CENTER_REGIONS } from './constants';

export default function Signup() {
  return (
    <div className="relative flex min-h-screen w-full flex-col bg-background-dark text-white">
      <header className="flex items-center justify-between border-b border-surface-border bg-background-dark/95 px-6 py-4 backdrop-blur-md sticky top-0 z-50">
        <Link to="/" className="flex items-center gap-3">
          <div className="text-primary drop-shadow-[0_0_8px_rgba(0,243,255,0.5)]">
            <Database className="w-8 h-8" />
          </div>
          <span className="text-white text-xl font-bold tracking-tight">{APP_NAME}</span>
        </Link>
        <div className="hidden md:flex items-center gap-6">
          <a className="text-text-dim hover:text-white text-sm font-medium transition-colors" href="#">Pricing</a>
          <a className="text-text-dim hover:text-white text-sm font-medium transition-colors" href="#">Docs</a>
          <span className="h-4 w-px bg-surface-border" />
          <Link className="text-white text-sm font-medium hover:text-primary transition-colors" to="/login">Log In</Link>
        </div>
      </header>

      <main className="flex flex-1 w-full max-w-[1440px] mx-auto p-4 lg:p-8">
        <div className="flex flex-col lg:flex-row w-full gap-8 lg:gap-16 rounded-3xl overflow-hidden bg-surface-dark border border-surface-border glow-box relative">

          {/* Left hero pane */}
          <div className="lg:w-5/12 relative flex flex-col justify-between p-8 lg:p-12 overflow-hidden bg-gradient-to-br from-background-dark via-[#0d1620] to-primary/10">
            <div
              className="absolute top-0 left-0 w-full h-full opacity-20 pointer-events-none"
              style={{ backgroundImage: 'radial-gradient(#00f3ff 1px, transparent 1px)', backgroundSize: '32px 32px' }}
            />
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-wider mb-6">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse shadow-[0_0_10px_#00f3ff]" />
                Developer Preview
              </div>
              <h1 className="text-4xl lg:text-5xl font-black leading-tight tracking-tight mb-4 glow-text">
                Supercharge your <span className="text-primary">Data Layer</span>
              </h1>
              <p className="text-text-dim text-lg mb-8 max-w-md">
                Join thousands of developers building the next generation of real-time apps on the world&apos;s fastest managed Redis service.
              </p>
            </div>

            <div className="relative w-full aspect-square max-w-[320px] mx-auto my-8 lg:my-0 flex items-center justify-center">
              <div className="absolute inset-0 bg-primary/20 blur-[80px] rounded-full mix-blend-screen" />
              <div className="relative w-48 h-48">
                <img
                  alt="Glowing abstract cyan cube"
                  className="w-full h-full object-cover rounded-2xl shadow-[0_0_50px_rgba(0,243,255,0.4)] border border-primary/30"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBlv9pECRYJ6C0gF0jNQ7Hths29Y03uQypJQ39EiKx5di-gCCi9WvjBiX0fimgsEo82gHnGZZqS-nZLnIrS1vK9FNfLRXgTHTZ4sVtvxYYMqjadmx12HZVxLeyRubmaR12j5q-pVaejhgpsg7rNtd9XKxBgUmcHqzQKheLxqkHqMyEoz1pBQO9cCsnNY6fSBkqYJSi9sVuBvk3j0Z6A6mHXlwCSh74YDFiUuXw5TwC2f-BJi2LB9zLx_Ef4ZiiUXFcueg1CiTRhILA"
                  style={{ filter: 'hue-rotate(160deg) saturate(1.5) brightness(1.2)' }}
                />
              </div>
            </div>

            <div className="relative z-10 grid gap-4 mt-auto">
              {[
                { Icon: Zap, title: 'Ultra Low Latency', desc: 'Sub-millisecond reads/writes optimized for edge.' },
                { Icon: Cloud, title: '99.999% Uptime', desc: 'Multi-zone availability with auto-failover.' },
              ].map(({ Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-4 p-4 rounded-xl bg-background-dark/50 border border-surface-border backdrop-blur-sm group hover:border-primary/50 transition-colors">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-black transition-colors">
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white">{title}</h3>
                    <p className="text-sm text-text-dim">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right form pane */}
          <div className="lg:w-7/12 flex flex-col justify-center p-8 lg:p-12 bg-surface-dark">
            <div className="max-w-xl mx-auto w-full">
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-white mb-2">Create your account</h2>
                <p className="text-text-dim">No credit card required for developer tier.</p>
              </div>

              <form className="flex flex-col gap-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Org */}
                  <label className="flex flex-col gap-2">
                    <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider">Organization / Tenant</span>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-primary transition-colors">
                        <Building2 className="w-5 h-5" />
                      </span>
                      <input className="w-full bg-background-dark border border-surface-border text-white text-sm rounded-lg focus:ring-primary focus:border-primary pl-10 p-3 placeholder-slate-600 transition-all focus:shadow-[0_0_15px_rgba(0,243,255,0.15)] outline-none" placeholder="e.g. acme-corp" type="text" />
                    </div>
                  </label>
                  {/* Email */}
                  <label className="flex flex-col gap-2">
                    <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider">Email Address</span>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-primary transition-colors">
                        <Mail className="w-5 h-5" />
                      </span>
                      <input className="w-full bg-background-dark border border-surface-border text-white text-sm rounded-lg focus:ring-primary focus:border-primary pl-10 p-3 placeholder-slate-600 transition-all focus:shadow-[0_0_15px_rgba(0,243,255,0.15)] outline-none" placeholder="dev@company.com" type="email" />
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Password */}
                  <label className="flex flex-col gap-2">
                    <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider">Password</span>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-primary transition-colors">
                        <Lock className="w-5 h-5" />
                      </span>
                      <input className="w-full bg-background-dark border border-surface-border text-white text-sm rounded-lg focus:ring-primary focus:border-primary pl-10 p-3 placeholder-slate-600 transition-all focus:shadow-[0_0_15px_rgba(0,243,255,0.15)] outline-none" placeholder="Min 8 characters" type="password" />
                    </div>
                  </label>
                  {/* Confirm */}
                  <label className="flex flex-col gap-2">
                    <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider">Confirm Password</span>
                    <div className="relative group">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-primary transition-colors">
                        <LockKeyhole className="w-5 h-5" />
                      </span>
                      <input className="w-full bg-background-dark border border-surface-border text-white text-sm rounded-lg focus:ring-primary focus:border-primary pl-10 p-3 placeholder-slate-600 transition-all focus:shadow-[0_0_15px_rgba(0,243,255,0.15)] outline-none" placeholder="Re-enter password" type="password" />
                    </div>
                  </label>
                </div>

                <div className="h-px bg-surface-border my-2" />

                {/* Region */}
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider flex items-center gap-2">
                    Data Center Region
                    <span title="Critical for performance"><Info className="w-3.5 h-3.5 text-primary" /></span>
                  </span>
                  <div className="relative group">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-primary transition-colors">
                      <Globe className="w-5 h-5" />
                    </span>
                    <select className="w-full bg-background-dark border border-surface-border text-white text-sm rounded-lg focus:ring-primary focus:border-primary pl-10 p-3 appearance-none transition-all focus:shadow-[0_0_15px_rgba(0,243,255,0.15)] outline-none">
                      {DATA_CENTER_REGIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-text-dim">
                      <ChevronDown className="w-5 h-5" />
                    </div>
                  </div>
                </label>

                {/* Tech stack */}
                <label className="flex flex-col gap-2">
                  <span className="text-xs font-mono font-medium text-text-dim uppercase tracking-wider">Primary Tech Stack</span>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {TECH_STACKS.map((stack) => (
                      <div key={stack.id} className="relative">
                        <input className="peer sr-only" id={stack.id} type="checkbox" />
                        <label
                          className="flex items-center justify-center p-3 text-sm font-medium border border-surface-border rounded-lg cursor-pointer bg-background-dark text-text-dim hover:text-white transition-all peer-checked:border-transparent peer-checked:text-black peer-checked:font-bold peer-checked:bg-cyan-amethyst peer-checked:shadow-[0_0_15px_rgba(0,243,255,0.4)]"
                          htmlFor={stack.id}
                        >
                          {stack.label}
                        </label>
                      </div>
                    ))}
                  </div>
                </label>

                {/* Terms */}
                <div className="flex items-center gap-3 mt-4">
                  <input className="w-4 h-4 text-primary bg-background-dark border-surface-border rounded focus:ring-primary" id="terms" type="checkbox" />
                  <label className="text-sm text-text-dim" htmlFor="terms">
                    I agree to the{' '}
                    <a className="text-primary hover:underline transition-colors" href="#">Terms of Service</a>{' '}
                    and{' '}
                    <a className="text-primary hover:underline transition-colors" href="#">Privacy Policy</a>.
                  </label>
                </div>

                <Button type="submit" variant="gradient" size="lg" className="w-full mt-4">
                  Create Developer Account
                </Button>

                <p className="text-center text-sm text-text-dim mt-4">
                  Already have an account?{' '}
                  <Link className="text-white hover:text-primary font-medium transition-colors" to="/login">Log in</Link>
                </p>
              </form>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
