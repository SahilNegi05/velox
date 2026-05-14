import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Database, Zap, Cloud, Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { APP_NAME } from './constants';
import { useAuth } from './auth/AuthContext';
import { ApiClientError } from './api/client';

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // Form state
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);

  // Submission state
  const [loading, setLoading]         = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError('');
    setFieldErrors({});

    // Basic client-side guard
    if (!email || !password) {
      setFieldErrors({ email: !email ? 'Email is required' : '', password: !password ? 'Password is required' : '' });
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
    <div className="min-h-screen w-full flex bg-background-app text-text-main font-sans">
      
      {/* Left Pane - Branding & Illustration */}
      <div className="hidden lg:flex flex-col justify-between w-5/12 bg-dark p-12 text-white relative overflow-hidden">
        {/* Subtle background decoration */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[100px] translate-x-1/3 -translate-y-1/3 pointer-events-none"></div>
        
        <div className="relative z-10">
          <Link to="/" className="flex items-center gap-3 mb-16 inline-flex">
            <div className="text-accent">
              <Database className="w-8 h-8" />
            </div>
            <span className="text-white text-2xl font-bold tracking-tight">{APP_NAME}</span>
          </Link>

          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/20 text-primary text-sm font-semibold mb-8">
            <span className="w-2 h-2 rounded-full bg-primary"></span>
            Welcome Back
          </div>
          
          <h1 className="text-4xl xl:text-5xl font-bold leading-tight mb-6">
            Log in to your <br/>
            <span className="text-primary">control plane.</span>
          </h1>
          <p className="text-white/70 text-lg max-w-sm mb-12 leading-relaxed">
            Manage your high-throughput applications and scale your in-memory infrastructure with ease.
          </p>
        </div>

        <div className="relative z-10 grid gap-4">
          {[
            { Icon: Zap,   title: 'Ultra Low Latency', desc: 'Sub-millisecond reads/writes optimized for edge.' },
            { Icon: Cloud, title: '99.999% Uptime',    desc: 'Multi-zone availability with auto-failover.' },
          ].map(({ Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-5 p-5 rounded-3xl bg-surface/5 border border-white/10 backdrop-blur-sm">
              <div className="p-3 rounded-2xl bg-primary/20 text-primary">
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-white mb-1">{title}</h3>
                <p className="text-sm text-white/60">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Pane - Form */}
      <div className="flex-1 flex flex-col justify-center items-center p-8 sm:p-12">
        
        {/* Mobile Header (only visible on small screens) */}
        <div className="lg:hidden w-full max-w-md mb-12 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="text-text-main">
              <Database className="w-6 h-6" />
            </div>
            <span className="text-text-main text-xl font-bold tracking-tight">{APP_NAME}</span>
          </Link>
          <Link className="text-sm font-semibold text-text-dim hover:text-text-main transition-colors" to="/signup">
            Sign Up
          </Link>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-10">
            <h2 className="text-3xl font-bold text-text-main mb-3">Sign in</h2>
            <p className="text-text-dim">Enter your details below to access your dashboard.</p>
          </div>

          {/* Global error banner */}
          {globalError && (
            <div className="flex items-center gap-3 mb-8 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="font-medium">{globalError}</span>
            </div>
          )}

          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            
            {/* Email */}
            <div className="flex flex-col gap-2">
              <label htmlFor="login-email" className="text-sm font-semibold text-text-main ml-1">
                Email Address
              </label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                  <Mail className="w-5 h-5" />
                </span>
                <input
                  id="login-email"
                  className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.email ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                  placeholder="dev@company.com"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>
              {fieldErrors.email && (
                <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.email}</p>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between ml-1 mr-1">
                <label htmlFor="login-password" className="text-sm font-semibold text-text-main">
                  Password
                </label>
                <a href="#" className="text-sm text-primary hover:text-primary-hover font-semibold transition-colors">Forgot password?</a>
              </div>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                  <Lock className="w-5 h-5" />
                </span>
                <input
                  id="login-password"
                  className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 pr-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.password ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                  placeholder="••••••••"
                  type={showPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-dim hover:text-text-main transition-colors"
                  onClick={() => setShowPw(v => !v)}
                >
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.password}</p>
              )}
            </div>

            <button
              id="login-submit"
              type="submit"
              className="w-full mt-4 bg-dark text-white rounded-full py-4 px-8 font-semibold text-lg flex items-center justify-center gap-2 hover:bg-dark/90 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>

            <p className="text-center text-text-dim mt-6">
              Don&apos;t have an account?{' '}
              <Link className="text-text-main hover:text-primary font-bold transition-colors" to="/signup">Sign up</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
