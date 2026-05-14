import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Database,
  Zap,
  Cloud,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { APP_NAME } from './constants';
import { useAuth } from './auth/AuthContext';
import { ApiClientError } from './api/client';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Submission state
  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError('');
    setFieldErrors({});

    // Basic client-side guard
    if (!email || !password) {
      setFieldErrors({
        email: !email ? 'Email is required' : '',
        password: !password ? 'Password is required' : '',
      });
      return;
    }

    setLoading(true);
    try {
      await login({ email, password });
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
            Welcome Back
          </div>

          <h1 className="mb-6 text-4xl font-bold leading-tight xl:text-5xl">
            Log in to your <br />
            <span className="text-primary">control plane.</span>
          </h1>
          <p className="mb-12 max-w-sm text-lg leading-relaxed text-white/70">
            Manage your high-throughput applications and scale your in-memory infrastructure with
            ease.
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
      <div className="flex flex-1 flex-col items-center justify-center p-8 sm:p-12">
        {/* Mobile Header (only visible on small screens) */}
        <div className="mb-12 flex w-full max-w-md items-center justify-between lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <div className="text-text-main">
              <Database className="h-6 w-6" />
            </div>
            <span className="text-xl font-bold tracking-tight text-text-main">{APP_NAME}</span>
          </Link>
          <Link
            className="text-sm font-semibold text-text-dim transition-colors hover:text-text-main"
            to="/signup"
          >
            Sign Up
          </Link>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-10">
            <h2 className="mb-3 text-3xl font-bold text-text-main">Sign in</h2>
            <p className="text-text-dim">Enter your details below to access your dashboard.</p>
          </div>

          {/* Global error banner */}
          {globalError && (
            <div className="mb-8 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
              <AlertCircle className="h-5 w-5 shrink-0" />
              <span className="font-medium">{globalError}</span>
            </div>
          )}

          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            {/* Email */}
            <div className="flex flex-col gap-2">
              <label htmlFor="login-email" className="ml-1 text-sm font-semibold text-text-main">
                Email Address
              </label>
              <div className="group relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                  <Mail className="h-5 w-5" />
                </span>
                <input
                  id="login-email"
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

            {/* Password */}
            <div className="flex flex-col gap-2">
              <div className="ml-1 mr-1 flex items-center justify-between">
                <label htmlFor="login-password" className="text-sm font-semibold text-text-main">
                  Password
                </label>
                <a
                  href="#"
                  className="text-sm font-semibold text-primary transition-colors hover:text-primary-hover"
                >
                  Forgot password?
                </a>
              </div>
              <div className="group relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-text-dim">
                  <Lock className="h-5 w-5" />
                </span>
                <input
                  id="login-password"
                  className={`focus:ring-primary/20 w-full rounded-2xl border bg-surface p-4 pl-12 pr-12 text-base text-text-main outline-none transition-all focus:ring-4 ${fieldErrors.password ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                  placeholder="••••••••"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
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
                <p className="ml-1 mt-1 text-sm font-medium text-red-500">{fieldErrors.password}</p>
              )}
            </div>

            <button
              id="login-submit"
              type="submit"
              className="hover:bg-dark/90 focus-visible:ring-primary/40 mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-dark px-8 py-4 text-lg font-semibold text-white shadow-md transition-all duration-200 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background-app active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-70 motion-reduce:active:scale-100"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>

            <p className="mt-6 text-center text-text-dim">
              Don&apos;t have an account?{' '}
              <Link
                className="font-bold text-text-main transition-colors hover:text-primary"
                to="/signup"
              >
                Sign up
              </Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
