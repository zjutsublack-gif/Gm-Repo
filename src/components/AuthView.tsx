import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Mail,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  ArrowRight,
  Clock,
  ShieldAlert,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Compass,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import {
  auth,
  ensureUserProfile,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  type UserProfile,
} from '../lib/firebase';

interface AuthViewProps {
  user: User | null;
  profile: UserProfile | null;
  externalError: string | null;
  onClearExternalError: () => void;
  onProfileReady: (profile: UserProfile) => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  const message = err instanceof Error ? err.message : String(err);

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method). Use Google Sign-In or enable Email/Password.';
    default:
      return message || 'Authentication failed. Please try again.';
  }
}

export const AuthView: React.FC<AuthViewProps> = ({
  user,
  profile,
  externalError,
  onClearExternalError,
  onProfileReady,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const combinedError = localError || externalError;

  const clearNotices = () => {
    setLocalError(null);
    setInfoMsg(null);
    onClearExternalError();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotices();

    if (!email.trim() || !password) {
      setLocalError('Please enter both your email address and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setLocalError('Password must be at least 6 characters long.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(email, password, displayName);
        setInfoMsg('Verification email sent! Please check your inbox to activate your account.');
      } else {
        const loggedIn = await signInWithEmail(email, password);
        if (loggedIn.emailVerified) {
          const prof = await ensureUserProfile(loggedIn);
          onProfileReady(prof);
        }
      }
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    clearNotices();
    setBusy(true);
    try {
      const loggedIn = await signInWithGoogle();
      if (loggedIn.emailVerified) {
        const prof = await ensureUserProfile(loggedIn);
        onProfileReady(prof);
      }
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    clearNotices();
    if (!email.trim()) {
      setLocalError('Enter your email address above first so we can send a reset link.');
      return;
    }
    setBusy(true);
    try {
      await requestPasswordReset(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}.`);
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!auth.currentUser) return;
    clearNotices();
    setBusy(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      if (auth.currentUser.emailVerified) {
        const prof = await ensureUserProfile(auth.currentUser);
        onProfileReady(prof);
      } else {
        setLocalError('Your email is still unverified. Click the link in your inbox, then try again.');
      }
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    clearNotices();
    setBusy(true);
    try {
      await resendVerificationEmail(auth.currentUser);
      setInfoMsg(`Verification link re-sent to ${auth.currentUser.email}.`);
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshAccessStatus = async () => {
    if (!auth.currentUser) return;
    clearNotices();
    setBusy(true);
    try {
      const prof = await ensureUserProfile(auth.currentUser);
      onProfileReady(prof);
    } catch (err) {
      setLocalError(mapFirebaseAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    clearNotices();
    setBusy(true);
    try {
      await signOutUser();
    } finally {
      setBusy(false);
    }
  };

  // Gate 1: Email Verification Required
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-[#5B3DF5]/10 text-[#5B3DF5] flex items-center justify-center">
              <Mail className="w-5 h-5" />
            </div>
            <img src="/logo.png" alt="Bolt Maps Scraper" className="w-8 h-8 rounded-lg object-cover" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Verify your email
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              We sent a verification link to{' '}
              <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong>. Open the
              link in your inbox, then continue below.
            </p>
          </div>

          {combinedError && (
            <div className="p-3 rounded-xl bg-[#F97352]/10 border border-[#F97352]/30 text-xs text-[#C24124] dark:text-orange-300">
              {combinedError}
            </div>
          )}
          {infoMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300">
              {infoMsg}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCheckEmailVerified}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busy ? 'Checking verification...' : "I've Verified — Continue"}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleResendVerification}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Resend Verification Email
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleSignOut}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2: Account Blocked
  if (user && profile?.status === 'blocked') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-[#F97352]/10 text-[#F97352] flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <img src="/logo.png" alt="Bolt Maps Scraper" className="w-8 h-8 rounded-lg object-cover" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Account Access Blocked
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Access for <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong>{' '}
              has been suspended by a workspace administrator. Contact your admin if you believe
              this is an error.
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-white text-white dark:text-slate-950 hover:opacity-90 transition-opacity"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // Gate 3: Pending Administrator Approval
  if (user && profile?.status === 'pending') {
    return (
      <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 shadow-sm space-y-5">
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <img src="/logo.png" alt="Bolt Maps Scraper" className="w-8 h-8 rounded-lg object-cover" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold">
              Pending Approval
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 pt-1">
              Waiting for Admin Approval
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Your account (<strong className="text-slate-800 dark:text-slate-200">{user.email}</strong>
              ) is registered and verified. Once an administrator clicks <strong>Allow</strong> in
              the Admin Panel, your workspace will unlock automatically.
            </p>
          </div>

          {combinedError && (
            <div className="p-3 rounded-xl bg-[#F97352]/10 border border-[#F97352]/30 text-xs text-[#C24124] dark:text-orange-300">
              {combinedError}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleRefreshAccessStatus}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              Check Status
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleSignOut}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 0: Main Login / Sign-Up Screen
  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Brand & Pipeline Preview Panel (Matches Dashboard Hero Aesthetic) */}
        <div className="hidden lg:flex lg:col-span-6 rounded-2xl p-8 text-white flex-col justify-between relative overflow-hidden border border-white/10 bg-[radial-gradient(110%_110%_at_90%_15%,rgba(91,61,245,0.55)_0%,rgba(28,24,56,0.92)_45%,#111116_100%)]">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Bolt Maps Scraper"
              className="w-9 h-9 rounded-xl object-cover border border-white/15"
            />
            <div>
              <div className="text-sm font-bold tracking-tight">Bolt Maps Scraper</div>
              <div className="text-[11px] text-white/60">Lead Intelligence & Enrichment</div>
            </div>
          </div>

          <div className="space-y-5 my-8">
            <h2 className="text-2xl font-bold tracking-tight leading-snug">
              Extract, enrich, and audit local business leads at scale.
            </h2>
            <p className="text-xs text-white/70 leading-relaxed max-w-md">
              Multi-user Google Maps extraction with parallel Home, Contact, and About page email
              crawling, local SEO audits, and isolated team workspaces.
            </p>

            {/* Funnel Visual Accent Bar */}
            <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px] text-white/70">
                <span>Extraction Pipeline</span>
                <span className="font-mono-tabular text-emerald-400">Multi-User Ready</span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#F97352] via-[#A855F7] to-[#5B3DF5]" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="flex items-center gap-1.5 text-[11px] text-white/80">
                  <Compass className="w-3.5 h-3.5 text-[#F97352]" />
                  <span>3×3 Ultra Grid</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-white/80">
                  <Globe className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Email 1 &amp; 2</span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-white/80">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#8E79FF]" />
                  <span>Admin Gated</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-white/50">
            <span>Workspace Access Control</span>
            <span className="font-mono-tabular">CSV · XLSX · Sheets</span>
          </div>
        </div>

        {/* Right Authentication Card */}
        <div className="lg:col-span-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-7 sm:p-9 shadow-xs flex flex-col justify-center">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center gap-2.5 mb-6">
            <img src="/logo.png" alt="Bolt Maps Scraper" className="w-8 h-8 rounded-lg object-cover" />
            <span className="text-sm font-bold tracking-tight">Bolt Maps Scraper</span>
          </div>

          {/* Header & Mode Switch */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                {mode === 'signin' ? 'Sign in to workspace' : 'Create an account'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'signin'
                  ? 'Access your isolated lead pipeline and saved sessions.'
                  : 'Register with email or Google. Admin approval applies to new users.'}
              </p>
            </div>
          </div>

          {/* Mode Toggle Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F5F7] dark:bg-slate-950 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                clearNotices();
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'signin'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                clearNotices();
              }}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'signup'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Google Sign-In Button */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleLogin}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </button>

          {/* Divider */}
          <div className="relative my-5 flex items-center">
            <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            <span className="px-3 text-[11px] font-medium text-slate-400">or with email</span>
            <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
          </div>

          {/* Alerts */}
          {combinedError && (
            <div className="mb-4 p-3 rounded-xl bg-[#F97352]/10 border border-[#F97352]/30 text-xs text-[#C24124] dark:text-orange-300 leading-relaxed">
              {combinedError}
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 leading-relaxed">
              {infoMsg}
            </div>
          )}

          {/* Email / Password Form */}
          <form onSubmit={handleEmailSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5B3DF5]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5B3DF5]"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] font-medium text-[#5B3DF5] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  className="w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F4F5F7] dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#5B3DF5]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#111116] dark:bg-[#5B3DF5] text-white hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {busy
                ? mode === 'signin'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'signin'
                ? 'Sign In'
                : 'Create Account'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
