import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Mail,
  Eye,
  EyeOff,
  Clock,
  ShieldAlert,
  CheckCircle2,
  LogOut,
  RefreshCw,
  Moon,
  Sun,
  Languages,
  ChevronDown,
  X,
} from 'lucide-react';
import {
  auth,
  ensureUserProfile,
  requestPasswordReset,
  resendVerificationEmail,
  signInWithEmail,
  signInWithGithub,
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

type LocaleCode = 'en' | 'es' | 'fr' | 'de';

const COPY: Record<
  LocaleCode,
  {
    langLabel: string;
    darkTheme: string;
    lightTheme: string;
    loginTitle: string;
    signupTitle: string;
    fullName: string;
    email: string;
    password: string;
    forgotPassword: string;
    loginBtn: string;
    loggingIn: string;
    signupBtn: string;
    creating: string;
    orContinue: string;
    googleBtn: string;
    newHere: string;
    createFree: string;
    haveAccount: string;
    signInLink: string;
    termsPrefix: string;
    termsLink: string;
  }
> = {
  en: {
    langLabel: 'English',
    darkTheme: 'Dark Theme',
    lightTheme: 'Light Theme',
    loginTitle: 'Log in',
    signupTitle: 'Create account',
    fullName: 'Full Name',
    email: 'Email',
    password: 'Password',
    forgotPassword: 'Forgot password?',
    loginBtn: 'Log In',
    loggingIn: 'Logging in...',
    signupBtn: 'Create Account',
    creating: 'Creating account...',
    orContinue: 'or continue with',
    googleBtn: 'Continue with Google',
    newHere: 'New here?',
    createFree: 'Create a free account',
    haveAccount: 'Already have an account?',
    signInLink: 'Log in',
    termsPrefix: 'By continuing, you agree to our',
    termsLink: 'Terms of Service',
  },
  es: {
    langLabel: 'Español',
    darkTheme: 'Tema Oscuro',
    lightTheme: 'Tema Claro',
    loginTitle: 'Iniciar sesión',
    signupTitle: 'Crear cuenta',
    fullName: 'Nombre completo',
    email: 'Correo electrónico',
    password: 'Contraseña',
    forgotPassword: '¿Olvidaste tu contraseña?',
    loginBtn: 'Iniciar Sesión',
    loggingIn: 'Iniciando...',
    signupBtn: 'Crear Cuenta',
    creating: 'Creando cuenta...',
    orContinue: 'o continuar con',
    googleBtn: 'Continuar con Google',
    newHere: '¿Nuevo aquí?',
    createFree: 'Crea una cuenta gratis',
    haveAccount: '¿Ya tienes cuenta?',
    signInLink: 'Iniciar sesión',
    termsPrefix: 'Al continuar, aceptas nuestros',
    termsLink: 'Términos de Servicio',
  },
  fr: {
    langLabel: 'Français',
    darkTheme: 'Thème Sombre',
    lightTheme: 'Thème Clair',
    loginTitle: 'Connexion',
    signupTitle: 'Créer un compte',
    fullName: 'Nom complet',
    email: 'E-mail',
    password: 'Mot de passe',
    forgotPassword: 'Mot de passe oublié ?',
    loginBtn: 'Se Connecter',
    loggingIn: 'Connexion...',
    signupBtn: 'Créer un Compte',
    creating: 'Création...',
    orContinue: 'ou continuer avec',
    googleBtn: 'Continuer avec Google',
    newHere: 'Nouveau ici ?',
    createFree: 'Créer un compte gratuit',
    haveAccount: 'Déjà un compte ?',
    signInLink: 'Se connecter',
    termsPrefix: 'En continuant, vous acceptez nos',
    termsLink: "Conditions d'utilisation",
  },
  de: {
    langLabel: 'Deutsch',
    darkTheme: 'Dunkles Design',
    lightTheme: 'Helles Design',
    loginTitle: 'Anmelden',
    signupTitle: 'Konto erstellen',
    fullName: 'Vollständiger Name',
    email: 'E-Mail',
    password: 'Passwort',
    forgotPassword: 'Passwort vergessen?',
    loginBtn: 'Anmelden',
    loggingIn: 'Anmeldung...',
    signupBtn: 'Konto erstellen',
    creating: 'Wird erstellt...',
    orContinue: 'oder fortfahren mit',
    googleBtn: 'Mit Google fortfahren',
    newHere: 'Neu hier?',
    createFree: 'Kostenloses Konto erstellen',
    haveAccount: 'Schon ein Konto?',
    signInLink: 'Anmelden',
    termsPrefix: 'Mit dem Fortfahren stimmst du unseren',
    termsLink: 'Nutzungsbedingungen',
  },
};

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
      return 'An account with this email already exists. Try logging in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using another sign-in provider. Sign in with that method instead.';
    case 'auth/operation-not-allowed':
      return 'This sign-in provider is not yet enabled in Firebase Console (Authentication → Sign-in method).';
    default:
      return message || 'Authentication failed. Please try again.';
  }
}

const PixelMascotsHeader: React.FC = () => (
  <div className="w-full flex justify-center pointer-events-none select-none -mb-[2px] relative z-20">
    <svg
      viewBox="0 0 280 72"
      className="w-[248px] h-[64px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {/* Floating steam pixels over mug */}
      <rect x="20" y="20" width="3" height="3" fill="#CBD5E1" fillOpacity="0.65" />
      <rect x="23" y="25" width="3" height="3" fill="#CBD5E1" fillOpacity="0.55" />
      <rect x="20" y="31" width="3" height="3" fill="#CBD5E1" fillOpacity="0.65" />

      {/* Pixel Coffee Mug (Left) */}
      <rect x="11" y="54" width="5" height="3" fill="#E2E8F0" />
      <rect x="9" y="57" width="3" height="7" fill="#E2E8F0" />
      <rect x="11" y="64" width="5" height="3" fill="#E2E8F0" />
      <rect x="15" y="47" width="18" height="25" fill="#F8FAFC" />
      <rect x="17" y="47" width="14" height="3" fill="#4B2C20" />
      <rect x="15" y="55" width="18" height="6" fill="#F472B6" />
      <rect x="15" y="68" width="18" height="4" fill="#CBD5E1" />

      {/* Pink Pixel Slime Mascot (Left-Center) */}
      <rect x="78" y="12" width="10" height="6" fill="#F9A8D4" />
      <rect x="73" y="18" width="20" height="6" fill="#F472B6" />
      <rect x="65" y="24" width="38" height="6" fill="#F472B6" />
      <rect x="57" y="30" width="54" height="8" fill="#F472B6" />
      <rect x="49" y="38" width="70" height="14" fill="#EC4899" />
      <rect x="43" y="52" width="82" height="10" fill="#EC4899" />
      <rect x="49" y="62" width="70" height="10" fill="#DB2777" />
      {/* Tiny pixel flower on pink mascot */}
      <rect x="59" y="26" width="4" height="4" fill="#FFFFFF" />
      <rect x="65" y="26" width="4" height="4" fill="#FFFFFF" />
      <rect x="62" y="23" width="4" height="4" fill="#FFFFFF" />
      <rect x="62" y="29" width="4" height="4" fill="#FFFFFF" />
      <rect x="62" y="26" width="4" height="4" fill="#FACC15" />
      {/* Pink mascot highlight & eyes */}
      <rect x="73" y="20" width="6" height="4" fill="#FBCFE8" />
      <rect x="69" y="45" width="6" height="6" fill="#09090B" />
      <rect x="93" y="45" width="6" height="6" fill="#09090B" />
      {/* Pink mascot little paw */}
      <rect x="43" y="64" width="6" height="8" fill="#F472B6" />
      <rect x="111" y="66" width="8" height="6" fill="#F472B6" />

      {/* Blue Pixel Slime Mascot (Right-Center) */}
      <rect x="188" y="14" width="10" height="6" fill="#93C5FD" />
      <rect x="183" y="20" width="20" height="6" fill="#60A5FA" />
      <rect x="175" y="26" width="38" height="6" fill="#60A5FA" />
      <rect x="167" y="32" width="54" height="8" fill="#3B82F6" />
      <rect x="159" y="40" width="70" height="14" fill="#3B82F6" />
      <rect x="153" y="54" width="82" height="10" fill="#2563EB" />
      <rect x="159" y="64" width="70" height="8" fill="#1D4ED8" />
      {/* Blue mascot highlight & eyes */}
      <rect x="184" y="22" width="6" height="4" fill="#BFDBFE" />
      <rect x="179" y="47" width="6" height="6" fill="#09090B" />
      <rect x="203" y="47" width="6" height="6" fill="#09090B" />
      {/* Blue mascot arms & pixel magnifier/paddle */}
      <rect x="229" y="55" width="8" height="6" fill="#60A5FA" />
      <rect x="235" y="48" width="6" height="8" fill="#94A3B8" />
      <rect x="239" y="42" width="6" height="8" fill="#CBD5E1" />
      <rect x="236" y="20" width="26" height="5" fill="#F8FAFC" />
      <rect x="236" y="39" width="26" height="5" fill="#F8FAFC" />
      <rect x="236" y="20" width="5" height="24" fill="#F8FAFC" />
      <rect x="257" y="20" width="5" height="24" fill="#F8FAFC" />
      <rect x="241" y="25" width="16" height="14" fill="#BAE6FD" fillOpacity="0.35" />
    </svg>
  </div>
);

const CardWaveBackdrop: React.FC = () => (
  <svg
    viewBox="0 0 420 140"
    className="absolute top-0 right-0 w-full h-36 pointer-events-none select-none opacity-60"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="authWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.05" />
        <stop offset="45%" stopColor="#A855F7" stopOpacity="0.38" />
        <stop offset="100%" stopColor="#EC4899" stopOpacity="0.22" />
      </linearGradient>
    </defs>
    {[0, 7, 14, 21, 28, 35, 42].map((offset, idx) => (
      <path
        key={idx}
        d={`M 90 ${-10 + offset * 0.6} C 190 ${55 + offset}, 295 ${-5 + offset * 0.7}, 435 ${65 + offset * 0.9}`}
        fill="none"
        stroke="url(#authWaveGrad)"
        strokeWidth="1"
      />
    ))}
  </svg>
);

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

  const [locale, setLocale] = useState<LocaleCode>('en');
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [isDarkCard, setIsDarkCard] = useState(true);
  const [termsOpen, setTermsOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const t = COPY[locale];
  const combinedError = localError || externalError;

  useEffect(() => {
    const saved = localStorage.getItem('bolt_scraper_theme_v1');
    if (saved === 'light') {
      setIsDarkCard(false);
    }
  }, []);

  const handleToggleTheme = () => {
    const next = !isDarkCard;
    setIsDarkCard(next);
    localStorage.setItem('bolt_scraper_theme_v1', next ? 'dark' : 'light');
    if (next) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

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
        setInfoMsg('Verification email sent! Check your inbox to activate your account.');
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

  const handleGithubLogin = async () => {
    clearNotices();
    setBusy(true);
    try {
      const loggedIn = await signInWithGithub();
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
      setLocalError('Enter your email address first so we can send a reset link.');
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
        setLocalError('Your email is still unverified. Open the link in your inbox, then try again.');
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

  const cardSurfaceClass = isDarkCard
    ? 'bg-[#060709]/95 border-white/12 text-white shadow-[0_24px_80px_rgba(0,0,0,0.8)]'
    : 'bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.35)]';

  const labelClass = isDarkCard ? 'text-slate-200' : 'text-slate-700';
  const inputClass = isDarkCard
    ? 'bg-[#0E1015] border-white/15 text-white placeholder:text-slate-500 focus:border-[#3B82F6]'
    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-[#3B82F6]';
  const secondaryBtnClass = isDarkCard
    ? 'bg-[#0E1015] hover:bg-white/5 border-white/15 text-white'
    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800';
  const mutedTextClass = isDarkCard ? 'text-slate-400' : 'text-slate-500';
  const dividerBorderClass = isDarkCard ? 'border-white/12' : 'border-slate-200';

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#090B10] flex flex-col justify-between">
      {/* Atmospheric Forest Backdrop */}
      <img
        src="/assets/aistudio/sign-in-gate-1200-BX0gIuE9_293d1045.webp"
        alt=""
        referrerPolicy="no-referrer"
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/60 pointer-events-none"
      />

      {/* Top Navigation Bar */}
      <header className="relative z-30 w-full px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5 shrink-0">
          <img
            src="/favicon.svg"
            alt="ZeusScrape"
            className="w-8 h-8 rounded-lg object-cover shadow-md"
          />
          <span className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
            ZeusScrape
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {/* Language Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md transition-colors whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5 text-slate-300" />
              <span>{t.langLabel}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {langMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-36 rounded-xl bg-[#0C0E14] border border-white/15 shadow-xl py-1 z-40">
                {(Object.keys(COPY) as LocaleCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setLocale(code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
                      locale === code
                        ? 'text-[#4C8DFF] bg-white/5 font-semibold'
                        : 'text-slate-200 hover:bg-white/5'
                    }`}
                  >
                    {COPY[code].langLabel}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Theme Pill Button */}
          <button
            type="button"
            onClick={handleToggleTheme}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/15 backdrop-blur-md transition-colors whitespace-nowrap"
          >
            {isDarkCard ? (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-300" />
                <span>{t.darkTheme}</span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-300" />
                <span>{t.lightTheme}</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Center Auth / Gate Container */}
      <main className="relative z-20 flex-1 flex items-center justify-center px-4 pb-10 pt-4">
        <div className="max-w-[408px] w-full">
          {/* Pixel Mascots Resting on Top Border */}
          <PixelMascotsHeader />

          {/* Gate 1: Email Verification Required */}
          {user && !user.emailVerified ? (
            <div className={`rounded-2xl border backdrop-blur-md p-7 relative overflow-hidden space-y-5 ${cardSurfaceClass}`}>
              <CardWaveBackdrop />
              <div className="relative z-10 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/15 text-[#4C8DFF] flex items-center justify-center">
                  <Mail className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight pt-1">Verify your email</h1>
                <p className={`text-xs leading-relaxed ${mutedTextClass}`}>
                  We sent a verification link to{' '}
                  <strong className={isDarkCard ? 'text-white' : 'text-slate-900'}>
                    {user.email}
                  </strong>
                  . Open the link in your inbox, then continue below.
                </p>
              </div>

              {combinedError && (
                <div className="relative z-10 p-3 rounded-lg bg-[#F97352]/15 border border-[#F97352]/40 text-xs text-orange-300">
                  {combinedError}
                </div>
              )}
              {infoMsg && (
                <div className="relative z-10 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-300">
                  {infoMsg}
                </div>
              )}

              <div className="relative z-10 space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckEmailVerified}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-50 transition-colors"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {busy ? 'Checking verification...' : "I've Verified — Continue"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border disabled:opacity-50 transition-colors ${secondaryBtnClass}`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Resend Verification Email
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium hover:underline ${mutedTextClass}`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : user && profile?.status === 'blocked' ? (
            /* Gate 2: Account Blocked */
            <div className={`rounded-2xl border backdrop-blur-md p-7 relative overflow-hidden space-y-5 ${cardSurfaceClass}`}>
              <CardWaveBackdrop />
              <div className="relative z-10 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-[#F97352]/15 text-[#F97352] flex items-center justify-center">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight pt-1">Account Blocked</h1>
                <p className={`text-xs leading-relaxed ${mutedTextClass}`}>
                  Access for{' '}
                  <strong className={isDarkCard ? 'text-white' : 'text-slate-900'}>
                    {user.email}
                  </strong>{' '}
                  has been suspended by an administrator. Contact your team admin if you need access
                  restored.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleSignOut}
                className="relative z-10 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : user && profile?.status === 'pending' ? (
            /* Gate 3: Pending Administrator Approval */
            <div className={`rounded-2xl border backdrop-blur-md p-7 relative overflow-hidden space-y-5 ${cardSurfaceClass}`}>
              <CardWaveBackdrop />
              <div className="relative z-10 space-y-2">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <h1 className="text-2xl font-bold tracking-tight pt-1">
                  Waiting for Approval
                </h1>
                <p className={`text-xs leading-relaxed ${mutedTextClass}`}>
                  Your account (
                  <strong className={isDarkCard ? 'text-white' : 'text-slate-900'}>
                    {user.email}
                  </strong>
                  ) is verified and queued. Once an admin clicks <strong>Allow</strong>, your
                  workspace unlocks automatically.
                </p>
              </div>

              {combinedError && (
                <div className="relative z-10 p-3 rounded-lg bg-[#F97352]/15 border border-[#F97352]/40 text-xs text-orange-300">
                  {combinedError}
                </div>
              )}

              <div className="relative z-10 flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRefreshAccessStatus}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Check Status
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border transition-colors ${secondaryBtnClass}`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            /* Gate 0: Main Login / Create Account Card */
            <div className={`rounded-2xl border backdrop-blur-md p-7 relative overflow-hidden ${cardSurfaceClass}`}>
              <CardWaveBackdrop />

              <div className="relative z-10">
                <h1 className="text-[26px] font-bold tracking-tight mb-5">
                  {mode === 'signin' ? t.loginTitle : t.signupTitle}
                </h1>

                {combinedError && (
                  <div className="mb-4 p-3 rounded-lg bg-[#F97352]/15 border border-[#F97352]/40 text-xs text-orange-400 leading-relaxed">
                    {combinedError}
                  </div>
                )}
                {infoMsg && (
                  <div className="mb-4 p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-400 leading-relaxed">
                    {infoMsg}
                  </div>
                )}

                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  {mode === 'signup' && (
                    <div>
                      <label className={`block text-xs font-semibold mb-1.5 ${labelClass}`}>
                        {t.fullName}
                      </label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        autoComplete="name"
                        placeholder="Alex Morgan"
                        className={`w-full px-3.5 py-2.5 text-sm rounded-lg border focus:outline-none transition-colors ${inputClass}`}
                      />
                    </div>
                  )}

                  <div>
                    <label className={`block text-xs font-semibold mb-1.5 ${labelClass}`}>
                      {t.email}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      required
                      className={`w-full px-3.5 py-2.5 text-sm rounded-lg border focus:outline-none transition-colors ${inputClass}`}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className={`text-xs font-semibold ${labelClass}`}>
                        {t.password}
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-xs font-medium text-[#4C8DFF] hover:underline"
                        >
                          {t.forgotPassword}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        required
                        className={`w-full pl-3.5 pr-10 py-2.5 text-sm rounded-lg border focus:outline-none transition-colors ${inputClass}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white disabled:opacity-50 transition-colors mt-1"
                  >
                    {busy
                      ? mode === 'signin'
                        ? t.loggingIn
                        : t.creating
                      : mode === 'signin'
                      ? t.loginBtn
                      : t.signupBtn}
                  </button>
                </form>

                {/* Divider */}
                <div className="relative my-5 flex items-center">
                  <div className={`flex-1 border-t ${dividerBorderClass}`} />
                  <span className={`px-3 text-xs ${mutedTextClass}`}>{t.orContinue}</span>
                  <div className={`flex-1 border-t ${dividerBorderClass}`} />
                </div>

                {/* OAuth Providers Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleLogin}
                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-lg border disabled:opacity-50 transition-colors ${secondaryBtnClass}`}
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGithubLogin}
                    className={`inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold rounded-lg border disabled:opacity-50 transition-colors ${secondaryBtnClass}`}
                  >
                    <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                      />
                    </svg>
                    <span>GitHub</span>
                  </button>
                </div>

                {/* Bottom Links */}
                <div className="mt-5 text-center space-y-2">
                  <p className={`text-xs ${mutedTextClass}`}>
                    {mode === 'signin' ? t.newHere : t.haveAccount}{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setMode(mode === 'signin' ? 'signup' : 'signin');
                        clearNotices();
                      }}
                      className="text-[#4C8DFF] font-medium hover:underline"
                    >
                      {mode === 'signin' ? t.createFree : t.signInLink}
                    </button>
                  </p>
                  <p className={`text-[11px] ${mutedTextClass}`}>
                    {t.termsPrefix}{' '}
                    <button
                      type="button"
                      onClick={() => setTermsOpen(true)}
                      className="text-[#4C8DFF] underline hover:opacity-85"
                    >
                      {t.termsLink}
                    </button>
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Terms of Service Modal */}
      {termsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTermsOpen(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#0B0D12] border border-white/15 p-6 text-white space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">ZeusScrape Terms of Service</h2>
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                className="text-slate-400 hover:text-white"
                aria-label="Close Terms"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              ZeusScrape is an authorized team workspace for extracting publicly available business
              listings and website contact details. New accounts require administrator approval before
              running scrapes, and access may be suspended by workspace admins at any time.
            </p>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setTermsOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-[#3B82F6] hover:bg-[#2563EB] text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
