import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Database, Zap, Cloud, Building2, Mail, Lock, LockKeyhole, Globe, ChevronDown, Info, Eye, EyeOff, Loader2, AlertCircle, ArrowRight } from 'lucide-react';
import { APP_NAME, TECH_STACKS, DATA_CENTER_REGIONS } from './constants';
import { useAuth } from './auth/AuthContext';
import { ApiClientError } from './api/client';

export default function Signup() {
  const navigate = useNavigate();
  const { signup } = useAuth();

  // Form state
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm]   = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [showCf, setShowCf]     = useState(false);
  const [agreed, setAgreed]     = useState(false);

  // Submission state
  const [loading, setLoading]         = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGlobalError('');
    const errs: Record<string, string> = {};

    if (!name.trim())    errs.name     = 'Name is required';
    if (!email.trim())   errs.email    = 'Email is required';
    if (password.length < 12) errs.password = 'Password must be at least 12 characters';
    if (password !== confirm) errs.confirm  = 'Passwords do not match';
    if (!agreed)              errs.terms    = 'You must accept the terms';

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
            Developer Preview
          </div>
          
          <h1 className="text-4xl xl:text-5xl font-bold leading-tight mb-6">
            Supercharge your <br/>
            <span className="text-primary">Data Layer.</span>
          </h1>
          <p className="text-white/70 text-lg max-w-sm mb-12 leading-relaxed">
            Join thousands of developers building the next generation of real-time apps.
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
      <div className="flex-1 flex flex-col justify-center items-center p-8 sm:p-12 overflow-y-auto">
        
        {/* Mobile Header (only visible on small screens) */}
        <div className="lg:hidden w-full max-w-xl mb-12 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2">
            <div className="text-text-main">
              <Database className="w-6 h-6" />
            </div>
            <span className="text-text-main text-xl font-bold tracking-tight">{APP_NAME}</span>
          </Link>
          <Link className="text-sm font-semibold text-text-dim hover:text-text-main transition-colors" to="/login">
            Log In
          </Link>
        </div>

        <div className="w-full max-w-xl">
          <div className="mb-10">
            <h2 className="text-3xl font-bold text-text-main mb-3">Create your account</h2>
            <p className="text-text-dim">No credit card required for developer tier.</p>
          </div>

          {/* Global error banner */}
          {globalError && (
            <div className="flex items-center gap-3 mb-8 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-sm">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span className="font-medium">{globalError}</span>
            </div>
          )}

          <form className="flex flex-col gap-6" onSubmit={handleSubmit} noValidate>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Name */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-name" className="text-sm font-semibold text-text-main ml-1">Full Name</label>
                <div className="relative group">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                    <Building2 className="w-5 h-5" />
                  </span>
                  <input
                    id="signup-name"
                    className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.name ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Jane Smith"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                  />
                </div>
                {fieldErrors.name && <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.name}</p>}
              </div>

              {/* Email */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-email" className="text-sm font-semibold text-text-main ml-1">Email Address</label>
                <div className="relative group">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                    <Mail className="w-5 h-5" />
                  </span>
                  <input
                    id="signup-email"
                    className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.email ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="dev@company.com"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </div>
                {fieldErrors.email && <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.email}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Password */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-password" className="text-sm font-semibold text-text-main ml-1">Password</label>
                <div className="relative group">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                    <Lock className="w-5 h-5" />
                  </span>
                  <input
                    id="signup-password"
                    className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 pr-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.password ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Min 12 characters"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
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
                {fieldErrors.password && <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.password}</p>}
              </div>

              {/* Confirm */}
              <div className="flex flex-col gap-2">
                <label htmlFor="signup-confirm" className="text-sm font-semibold text-text-main ml-1">Confirm Password</label>
                <div className="relative group">
                  <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                    <LockKeyhole className="w-5 h-5" />
                  </span>
                  <input
                    id="signup-confirm"
                    className={`w-full bg-surface border text-text-main text-base rounded-2xl pl-12 pr-12 p-4 transition-all outline-none focus:ring-4 focus:ring-primary/20 ${fieldErrors.confirm ? 'border-red-300 focus:border-red-400' : 'border-surface-border focus:border-primary'}`}
                    placeholder="Re-enter password"
                    type={showCf ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirm}
                    onChange={e => setConfirm(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showCf ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center text-text-dim hover:text-text-main transition-colors"
                    onClick={() => setShowCf(v => !v)}
                  >
                    {showCf ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                {fieldErrors.confirm && <p className="text-sm text-red-500 font-medium ml-1 mt-1">{fieldErrors.confirm}</p>}
              </div>
            </div>

            <div className="h-px bg-surface-border my-2" />

            {/* Region */}
            <div className="flex flex-col gap-2">
              <label htmlFor="signup-region" className="text-sm font-semibold text-text-main ml-1 flex items-center gap-2">
                Data Center Region
                <span title="Critical for performance"><Info className="w-4 h-4 text-text-dim" /></span>
              </label>
              <div className="relative group">
                <span className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-text-dim">
                  <Globe className="w-5 h-5" />
                </span>
                <select
                  id="signup-region"
                  className="w-full bg-surface border border-surface-border text-text-main text-base rounded-2xl pl-12 p-4 appearance-none transition-all outline-none focus:ring-4 focus:ring-primary/20 cursor-pointer hover:border-primary"
                >
                  {DATA_CENTER_REGIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 pr-4 flex items-center text-text-dim">
                  <ChevronDown className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Tech stack */}
            <div className="flex flex-col gap-3">
              <span className="text-sm font-semibold text-text-main ml-1">Primary Tech Stack</span>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {TECH_STACKS.map((stack) => (
                  <div key={stack.id} className="relative">
                    <input className="peer sr-only" id={stack.id} type="checkbox" />
                    <label
                      className="flex items-center justify-center p-3 text-sm font-semibold border border-surface-border rounded-xl cursor-pointer bg-surface text-text-dim hover:bg-background-app transition-all peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:text-primary"
                      htmlFor={stack.id}
                    >
                      {stack.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Terms */}
            <div className="flex flex-col gap-1 mt-4">
              <div className="flex items-start gap-3 ml-1">
                <input
                  className="w-5 h-5 mt-0.5 text-primary border-surface-border rounded-md focus:ring-primary cursor-pointer"
                  id="signup-terms"
                  type="checkbox"
                  checked={agreed}
                  onChange={e => setAgreed(e.target.checked)}
                />
                <label className="text-sm text-text-dim leading-relaxed cursor-pointer select-none" htmlFor="signup-terms">
                  I agree to the{' '}
                  <a className="text-text-main hover:text-primary font-semibold transition-colors" href="#">Terms of Service</a>{' '}
                  and{' '}
                  <a className="text-text-main hover:text-primary font-semibold transition-colors" href="#">Privacy Policy</a>.
                </label>
              </div>
              {fieldErrors.terms && <p className="text-sm text-red-500 font-medium pl-9">{fieldErrors.terms}</p>}
            </div>

            <button
              id="signup-submit"
              type="submit"
              className="w-full mt-4 bg-dark text-white rounded-full py-4 px-8 font-semibold text-lg flex items-center justify-center gap-2 hover:bg-dark/90 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Creating account...
                </>
              ) : (
                <>
                  Create Developer Account <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>

            <p className="text-center text-text-dim mt-4">
              Already have an account?{' '}
              <Link className="text-text-main hover:text-primary font-bold transition-colors" to="/login">Log in</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
