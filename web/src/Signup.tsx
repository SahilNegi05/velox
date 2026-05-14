import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Database,
  Zap,
  Cloud,
  Building2,
  Mail,
  Lock,
  LockKeyhole,
  Globe,
  ChevronDown,
  Info,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { APP_NAME, TECH_STACKS, DATA_CENTER_REGIONS } from './constants';
import { useAuth } from './auth/AuthContext';
import { ApiClientError } from './api/client';

export default function Signup() {
  const navigate = useNavigate();
  const { signup } = useAuth();

  // Form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showCf, setShowCf] = useState(false);
  const [agreed, setAgreed] = useState(false);

  // Submission state
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError('');
    const errs: Record<string, string> = {};

    if (!name.trim()) errs.name = 'Name is required';
    if (!email.trim()) errs.email = 'Email is required';
    if (password.length < 12) errs.password = 'Password must be at least 12 characters';
    if (password !== confirm) errs.confirm = 'Passwords do not match';
    if (!agreed) errs.terms = 'You must accept the terms';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }
    setFieldErrors({});

    setLoading(true);
    try {
      await signup({ name: name.trim(), email: email.trim(), password });
      navigate('/dashboard');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
        } else {
          setGlobalError(err.message);
        }
      } else {
        setGlobalError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full bg-background-app font-sans text-text-main">
      {/* Left Pane - Branding & Illustration */}
      <div className="relative hidden w-5/12 flex-col justify-between overflow-hidden bg-dark p-12 text-white lg:flex">
        {/* Subtle background decoration */}
        <div className="bg-primary/20 pointer-events-none absolute right-0 top-0 h-[500px] w-[500px] -translate-y-1/3 translate-x-1/3 rounded-full blur-[100px]"></div>

        <div className="relative z-10">
          <Link to="/" className="mb-16 flex inline-flex items-center gap-3">
            <div className="text-accent">
              <Database className="h-8 w-8" />
            </div>
            <span className="text-2xl font-bold tracking-tight text-white">{APP_NAME}</span>
          </Link>

          <div className="bg-primary/20 mb-8 inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-primary">
            <span className="h-2 w-2 rounded-full bg-primary"></span>
            Developer Preview
          </div>

          <h1 className="mb-6 text-4xl font-bold leading-tight xl:text-5xl">
            Supercharge your <br />
            <span className="text-primary">Data Layer.</span>
          </h1>
          <p className="mb-12 max-w-sm text-lg leading-relaxed text-white/70">
            Join thousands of developers building the next generation of real-time apps.
          </p>
        </div>

        <div className="relative z-10 grid gap-4">
          {[
            {
              Icon: Zap,
              title: 'Ultra Low Latency',
              desc: 'Sub-millisecond reads/writes optimized for edge.',
            },
            {
              Icon: Cloud,
              title: '99.999% Uptime',
              desc: 'Multi-zone availability with auto-failover.',
            },
          ].map(({ Icon, title, desc }) => (
            <div
              key={title}
              className="bg-surface/5 flex items-start gap-5 rounded-3xl border border-white/10 p-5 backdrop-blur-sm"
            >
              <div className="bg-primary/20 rounded-2xl p-3 text-primary">
                <Icon className="h-6 w-6" />
              </div>
              <div>
                <h3 className="mb-1 font-bold text-white">{title}</h3>
                <p className="text-sm text-white/60">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Pane - Form */}
      <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-8 sm:p-12">
        {/* Mobile Header (only visible on small screens) */}
        <div className="mb-12 flex w-full max-w-xl items-center justify-between lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <div className="text-text-main">
              <Database className="h-6 w-6" />
            </div>
            <span className="text-xl font-bold tracking-tight text-text-main">{APP_NAME}</span>
          </Link>
          <Link
            className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
            to="/login"
          >
            Log In
          </Link>
        </div>

        <div className="w-full max-w-xl">
          <div className="mb-10">
            <h2 className="mb-3 text-3xl font-bold text-text-main">Create your account</h2>
            <p className="text-text-dim">No credit card required for developer tier.</p>
          </div>

          {/* Global error banner */}
          {globalError && (
            <div className="mb-8 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-medium">{globalError}</span>
            </div>
          )}

          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Name */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-name" className="ml-1 text-sm font-semibold text-text-main">
                  Full Name
                </label>
                <div className="group relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                    <Building2 className="h-5 w-5" />
                  </span>
                  <input
                    id="signup-name"
                    className={`focus:ring-primary/20 w-full rounded-2xl border bg-surface p-4 pl-12 text-base text-text-main outline-none transition-all focus:ring-4 ${fieldErrors.name ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Jane Smith"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                {fieldErrors.name && (
                  <p className="ml-1 mt-1 text-sm font-medium text-red-500">{fieldErrors.name}</p>
                )}
              </div>

              {/* Email */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-email" className="ml-1 text-sm font-semibold text-text-main">
                  Email Address
                </label>
                <div className="group relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                    <Mail className="h-5 w-5" />
                  </span>
                  <input
                    id="signup-email"
                    className={`focus:ring-primary/20 w-full rounded-2xl border bg-surface p-4 pl-12 text-base text-text-main outline-none transition-all focus:ring-4 ${fieldErrors.email ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="dev@company.com"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="ml-1 mt-1 text-sm font-medium text-red-500">{fieldErrors.email}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Password */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="signup-password"
                  className="ml-1 text-sm font-semibold text-text-main"
                >
                  Password
                </label>
                <div className="group relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                    <Lock className="h-5 w-5" />
                  </span>
                  <input
                    id="signup-password"
                    className={`focus:ring-primary/20 w-full rounded-2xl border bg-surface p-4 pl-12 pr-12 text-base text-text-main outline-none transition-all focus:ring-4 ${fieldErrors.password ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Min 12 characters"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-4 text-text-dim transition-colors hover:text-text-main"
                    onClick={() => setShowPw((v) => !v)}
                  >
                    {showPw ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="ml-1 mt-1 text-sm font-medium text-red-500">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {/* Confirm */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="signup-confirm"
                  className="ml-1 text-sm font-semibold text-text-main"
                >
                  Confirm Password
                </label>
                <div className="group relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                    <LockKeyhole className="h-5 w-5" />
                  </span>
                  <input
                    id="signup-confirm"
                    className={`focus:ring-primary/20 w-full rounded-2xl border bg-surface p-4 pl-12 pr-12 text-base text-text-main outline-none transition-all focus:ring-4 ${fieldErrors.confirm ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Re-enter password"
                    type={showCf ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showCf ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-4 text-text-dim transition-colors hover:text-text-main"
                    onClick={() => setShowCf((v) => !v)}
                  >
                    {showCf ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {fieldErrors.confirm && (
                  <p className="ml-1 mt-1 text-sm font-medium text-red-500">
                    {fieldErrors.confirm}
                  </p>
                )}
              </div>
            </div>

            <div className="my-2 h-px bg-surface-border" />

            {/* Region */}
            <div className="flex flex-col gap-2">
              <label
                htmlFor="signup-region"
                className="ml-1 flex items-center gap-2 text-sm font-semibold text-text-main"
              >
                Data Center Region
                <span title="Critical for performance">
                  <Info className="h-4 w-4 text-text-dim" />
                </span>
              </label>
              <div className="group relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                  <Globe className="h-5 w-5" />
                </span>
                <select
                  id="signup-region"
                  className="focus:ring-primary/20 w-full cursor-pointer appearance-none rounded-2xl border border-surface-border bg-surface p-4 pl-12 text-base text-text-main outline-none transition-all hover:border-primary focus:ring-4"
                >
                  {DATA_CENTER_REGIONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4 text-text-dim">
                  <ChevronDown className="h-5 w-5" />
                </div>
              </div>
            </div>

            {/* Tech stack */}
            <div className="flex flex-col gap-3">
              <span className="ml-1 text-sm font-semibold text-text-main">Primary Tech Stack</span>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {TECH_STACKS.map((stack) => (
                  <div key={stack.id} className="relative">
                    <input className="peer sr-only" id={stack.id} type="checkbox" />
                    <label
                      className="peer-checked:bg-primary/10 flex cursor-pointer items-center justify-center rounded-xl border border-surface-border bg-surface p-3 text-sm font-semibold text-text-dim transition-all hover:bg-background-app peer-checked:border-primary peer-checked:text-primary"
                      htmlFor={stack.id}
                    >
                      {stack.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Terms */}
            <div className="mt-4 flex flex-col gap-1">
              <div className="ml-1 flex items-start gap-3">
                <input
                  className="mt-0.5 h-5 w-5 cursor-pointer rounded-md border-surface-border text-primary focus:ring-primary"
                  id="signup-terms"
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <label
                  className="cursor-pointer select-none text-sm leading-relaxed text-text-dim"
                  htmlFor="signup-terms"
                >
                  I agree to the{' '}
                  <a
                    className="font-semibold text-text-main transition-colors hover:text-primary"
                    href="#"
                  >
                    Terms of Service
                  </a>{' '}
                  and{' '}
                  <a
                    className="font-semibold text-text-main transition-colors hover:text-primary"
                    href="#"
                  >
                    Privacy Policy
                  </a>
                  .
                </label>
              </div>
              {fieldErrors.terms && (
                <p className="pl-9 text-sm font-medium text-red-500">{fieldErrors.terms}</p>
              )}
            </div>

            <button
              id="signup-submit"
              type="submit"
              className="hover:bg-dark/90 focus-visible:ring-primary/40 mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-dark px-8 py-4 text-lg font-semibold text-white shadow-md transition-all duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background-app active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:active:scale-100"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create Developer Account <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>

            <p className="mt-4 text-center text-text-dim">
              Already have an account?{' '}
              <Link
                className="font-bold text-text-main transition-colors hover:text-primary"
                to="/login"
              >
                Log in
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
