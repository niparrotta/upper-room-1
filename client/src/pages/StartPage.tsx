import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { APP_LOGO } from "@/lib/logo";
import bgStars from "@assets/bible-stars.jpg";
import { trackEvent } from "@/lib/track";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, ChevronLeft, X, BookOpen, Headphones, Church, Sparkles, Target, Sun, Compass } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

const APP_STORE_URL = "https://apps.apple.com/app/upper-room-learning/id6761140386";

function isNativePlatform(): boolean {
  try {
    return (window as any).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

type Mode = 'signin' | 'register';

interface EmailFormProps {
  onSuccess: () => void;
  onCantSignIn: () => void;
}

function EmailAuthForm({ onSuccess, onCantSignIn }: EmailFormProps) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noPasswordSet, setNoPasswordSet] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setNoPasswordSet(false);

    if (!email.trim() || !password.trim()) {
      setError(t('start.errEmailPassword', 'Please enter your email and password.'));
      return;
    }
    if (password.length < 8) {
      setError(t('start.errPasswordLength', 'Password must be at least 8 characters.'));
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'signin' ? '/api/auth/email/login' : '/api/auth/email/register';
      interface EmailPayload { email: string; password: string; firstName?: string; }
      const body: EmailPayload = { email: email.trim().toLowerCase(), password };
      if (mode === 'register' && firstName.trim()) {
        body.firstName = firstName.trim();
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });

      if (res.ok) {
        await queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
        onSuccess();
        return;
      }

      const data = await res.json().catch(() => ({}));

      if (data.error === 'NO_PASSWORD_SET') {
        setNoPasswordSet(true);
        return;
      }

      if (res.status === 409) {
        setError(t('start.errEmailExists', 'An account with this email already exists. Try signing in instead.'));
        setMode('signin');
        return;
      }
      if (res.status === 404) {
        setError(t('start.errNoAccount', 'No account found with that email. Try creating a new account.'));
        setMode('register');
        return;
      }
      if (res.status === 401) {
        setError(t('start.errWrongPassword', 'Incorrect password. Please try again.'));
        return;
      }

      setError(data.message || data.error || t('start.errGeneric', 'Something went wrong. Please try again.'));
    } catch {
      setError(t('start.errConnection', 'Could not connect. Please check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  };

  if (noPasswordSet) {
    return (
      <div className="w-full space-y-4">
        <div
          className="rounded-xl border p-4 text-sm leading-relaxed"
          style={{ background: 'hsl(var(--card) / 0.60)', borderColor: 'hsl(var(--primary) / 0.25)' }}
        >
          <p className="font-semibold text-foreground/90 mb-2">{t('start.noPasswordTitle', 'No password set yet')}</p>
          <p className="text-foreground/65 mb-3">
            {t('start.noPasswordNote', 'Your account was created with Replit and does not have a password yet. Use the recovery link below to set one.')}
          </p>
          <button
            onClick={() => { setNoPasswordSet(false); onCantSignIn(); }}
            className="text-primary underline underline-offset-2 text-sm font-medium"
            data-testid="button-recovery-from-no-password"
          >
            {t('start.cantSignInLink', "Can't sign in? Get a recovery link")}
          </button>
        </div>
        <Button
          variant="outline"
          className="w-full bg-card/30 border-primary/20 text-foreground/70"
          onClick={() => { setNoPasswordSet(false); setError(null); }}
          data-testid="button-back-to-signin"
        >
          {t('start.back', 'Back')}
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex gap-2 rounded-xl overflow-hidden border border-primary/20 bg-card/20">
        <button
          onClick={() => { setMode('signin'); setError(null); }}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors ${mode === 'signin' ? 'bg-primary text-primary-foreground' : 'text-foreground/60'}`}
          data-testid="button-mode-signin"
        >
          {t('start.signIn', 'Sign In')}
        </button>
        <button
          onClick={() => { setMode('register'); setError(null); }}
          className={`flex-1 py-2.5 text-sm font-medium transition-colors ${mode === 'register' ? 'bg-primary text-primary-foreground' : 'text-foreground/60'}`}
          data-testid="button-mode-register"
        >
          {t('start.createAccount', 'Create Account')}
        </button>
      </div>

      {mode === 'register' && (
        <Input
          type="text"
          placeholder={t('start.firstNamePlaceholder', 'First name (optional)')}
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
          data-testid="input-first-name"
          autoCapitalize="words"
          autoComplete="given-name"
        />
      )}

      <Input
        type="email"
        placeholder={t('start.emailPlaceholder', 'Email')}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
        data-testid="input-email"
        autoCapitalize="none"
        autoComplete="email"
      />

      <Input
        type="password"
        placeholder={t('start.passwordPlaceholder', 'Password (min 8 characters)')}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
        data-testid="input-password"
        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
        onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
      />

      {error && (
        <div
          className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs"
          style={{ background: 'hsl(var(--destructive) / 0.12)', color: 'hsl(var(--destructive))' }}
          data-testid="text-auth-error"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <Button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full py-5 text-base font-semibold rounded-2xl shadow-lg shadow-primary/25"
        size="lg"
        data-testid="button-auth-submit"
      >
        {loading ? (
          <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{mode === 'signin' ? t('start.signingIn', 'Signing in...') : t('start.creatingAccount', 'Creating account...')}</>
        ) : (
          mode === 'signin' ? t('start.signIn', 'Sign In') : t('start.createAccount', 'Create Account')
        )}
      </Button>

      {mode === 'signin' && (
        <button
          onClick={onCantSignIn}
          className="w-full text-center text-xs text-foreground/40 hover:text-foreground/60 transition-colors py-1"
          data-testid="button-cant-sign-in"
        >
          {t('start.cantSignIn', "Can't sign in?")}
        </button>
      )}
    </div>
  );
}

interface RecoveryFormProps {
  onBack: () => void;
}

function RecoveryForm({ onBack }: RecoveryFormProps) {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError(t('start.errEmailInvalid', 'Please enter a valid email address.'));
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/auth/recovery/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      if (res.ok) { setSent(true); return; }

      const data = await res.json().catch(() => ({}));
      setError(data.error || t('start.errGeneric', 'Something went wrong. Please try again.'));
    } catch {
      setError(t('start.errConnection', 'Could not connect. Please check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="w-full space-y-4">
        <div
          className="rounded-xl border p-4 text-sm leading-relaxed"
          style={{ background: 'hsl(var(--card) / 0.60)', borderColor: 'hsl(var(--primary) / 0.25)' }}
          data-testid="text-recovery-sent"
        >
          <p className="font-semibold text-foreground/90 mb-2">{t('start.recoverySentTitle', 'Check your email')}</p>
          <p className="text-foreground/65">
            {t('start.recoverySentNote', "If an account exists for that email, we've sent a sign-in link. It expires in 1 hour.")}
          </p>
        </div>
        <Button variant="outline" className="w-full bg-card/30 border-primary/20 text-foreground/70" onClick={onBack} data-testid="button-back-from-recovery">
          {t('start.back', 'Back')}
        </Button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-3">
      <div className="mb-1">
        <p className="text-sm font-semibold text-foreground/80 mb-1">{t('start.recoveryTitle', "Can't sign in?")}</p>
        <p className="text-xs text-foreground/50 leading-relaxed">
          {t('start.recoveryNote', "Enter your email and we'll send you a one-time link to sign in and set a password.")}
        </p>
      </div>
      <Input
        type="email"
        placeholder={t('start.emailPlaceholder', 'Email')}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
        data-testid="input-recovery-email"
        autoCapitalize="none"
        autoComplete="email"
        onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
      />
      {error && (
        <div className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs" style={{ background: 'hsl(var(--destructive) / 0.12)', color: 'hsl(var(--destructive))' }} data-testid="text-recovery-error">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <Button onClick={handleSubmit} disabled={loading} className="w-full py-5 text-base font-semibold rounded-2xl shadow-lg shadow-primary/25" size="lg" data-testid="button-recovery-submit">
        {loading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('start.sending', 'Sending...')}</> : t('start.sendRecoveryLink', 'Send Sign-In Link')}
      </Button>
      <button onClick={onBack} className="w-full text-center text-xs text-foreground/40 hover:text-foreground/60 transition-colors py-1" data-testid="button-back-to-login">
        {t('start.backToSignIn', 'Back to sign in')}
      </button>
    </div>
  );
}

function AppleLogo({ size = "md" }: { size?: "md" | "lg" }) {
  const cls = size === "lg" ? "w-7 h-7 flex-shrink-0" : "w-5 h-5 flex-shrink-0";
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cls}>
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
}


export default function StartPage() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();

  const FEATURES = [
    {
      icon: BookOpen,
      title: t('start.feature1Title', 'Daily Reading Plan'),
      desc: t('start.feature1Desc', 'A guided path from Genesis to Revelation'),
    },
    {
      icon: Headphones,
      title: t('start.feature2Title', 'Listen and Read Along'),
      desc: t('start.feature2Desc', 'Audio Scripture with text that keeps you present'),
    },
    {
      icon: Church,
      title: t('start.feature3Title', 'Sunday Mode'),
      desc: t('start.feature3Desc', 'Save verses live during church and revisit them later'),
    },
    {
      icon: Sparkles,
      title: t('start.feature4Title', 'Inner Room'),
      desc: t('start.feature4Desc', 'Ask, seek, and recognize what He shows you through scripture'),
    },
  ];
  const [native, setNative] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [invalidLink, setInvalidLink] = useState(false);
  const [stickyVisible, setStickyVisible] = useState(false);
  const heroCTARef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    setNative(isNativePlatform());
    setCanGoBack(sessionStorage.getItem('app_has_history') === '1');
    const params = new URLSearchParams(window.location.search);
    if (params.get('recovery') === 'invalid') {
      setInvalidLink(true);
      setShowAuth(true);
    }
  }, []);

  useEffect(() => {
    if (native) return;
    const el = heroCTARef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setStickyVisible(!entry.isIntersecting),
      { threshold: 0 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [native]);

  const handleBack = () => {
    if (canGoBack) window.history.back();
    else navigate('/');
  };

  const handleContinue = () => {
    trackEvent('start_continue_guest');
    navigate('/');
  };

  const handleAuthSuccess = () => navigate('/');

  const bgStyle: React.CSSProperties = {
    backgroundImage: `url(${bgStars})`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };

  if (native || showAuth) {
    return (
      <div className="min-h-screen text-foreground flex flex-col items-center justify-center overflow-hidden px-6 relative">
        <div className="fixed inset-0 -z-10" style={bgStyle} />
        <div className="fixed inset-0 -z-10" style={{ background: 'linear-gradient(to bottom, hsl(220 35% 6% / 0.35) 0%, hsl(220 35% 10% / 0.28) 100%)' }} />
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% 0%, hsl(38 50% 55% / 0.13) 0%, transparent 65%)' }} />

        <button
          onClick={native ? handleBack : () => setShowAuth(false)}
          className="absolute top-4 left-4 z-20 flex items-center justify-center w-10 h-10 rounded-full text-foreground/60 hover:text-foreground/90 hover:bg-white/10 transition-colors"
          aria-label="Back"
          data-testid="button-start-back"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <div className="w-full max-w-xs flex flex-col items-center relative z-10">
          <div className="relative inline-block mb-6">
            <div className="absolute -inset-5 bg-primary/10 rounded-[2rem] blur-2xl" />
            <div className="absolute -inset-1.5 rounded-3xl bg-card/20 backdrop-blur-sm border border-primary/10" />
            <img src={APP_LOGO} alt="The Upper Room" className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/25" data-testid="img-start-logo" />
          </div>

          <h1 className="text-2xl font-display font-bold text-primary mb-6 tracking-wide text-center" data-testid="text-start-title">
            {t('common.appName', 'THE UPPER ROOM')}
          </h1>

          {invalidLink && !showRecovery && (
            <div
              className="w-full mb-4 rounded-xl border px-4 py-3 text-xs flex items-start gap-2 relative"
              style={{ background: 'hsl(var(--destructive) / 0.10)', borderColor: 'hsl(var(--destructive) / 0.25)', color: 'hsl(var(--destructive))' }}
              data-testid="text-invalid-recovery-link"
            >
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <span>
                {t('start.invalidLink', 'Your sign-in link has expired or already been used.')}{' '}
                <button onClick={() => { setInvalidLink(false); setShowRecovery(true); }} className="underline underline-offset-2 font-medium" data-testid="button-request-new-link">
                  {t('start.requestNewLink', 'Request a new one')}
                </button>
              </span>
              <button onClick={() => setInvalidLink(false)} className="ml-auto shrink-0 opacity-60 hover:opacity-100" data-testid="button-dismiss-invalid-link">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div className="w-full space-y-3">
            {showRecovery ? (
              <RecoveryForm onBack={() => setShowRecovery(false)} />
            ) : (
              <>
                <EmailAuthForm onSuccess={handleAuthSuccess} onCantSignIn={() => setShowRecovery(true)} />
                {!native && (
                  <Button
                    variant="outline"
                    className="w-full py-5 text-sm font-medium rounded-2xl bg-card/30 backdrop-blur-sm border-primary/20 text-foreground/60 hover:bg-card/50"
                    onClick={handleContinue}
                    data-testid="button-start-continue"
                  >
                    {t('start.continueReading', "Continue to Web App")}
                  </Button>
                )}
              </>
            )}
          </div>

          <p className="mt-5 text-xs text-muted-foreground/35 text-center" data-testid="text-start-hint">
            {t('start.progressHint', 'Your progress saves when you sign in')}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground overflow-x-hidden" style={{ background: 'hsl(220 35% 7%)' }}>
      <div className="fixed inset-0 -z-10" style={bgStyle} />
      <div className="fixed inset-0 -z-10" style={{ background: 'linear-gradient(to bottom, hsl(220 35% 6% / 0.55) 0%, hsl(220 35% 8% / 0.85) 50%, hsl(220 35% 8%) 100%)' }} />

      {/* Top nav bar */}
      <div className="relative z-20 flex items-center justify-between px-5 pt-safe-top py-4">
        <div className="flex items-center gap-2.5">
          {canGoBack && (
            <button
              onClick={handleBack}
              className="flex items-center justify-center w-8 h-8 rounded-full text-foreground/50 hover:text-foreground/80 hover:bg-white/8 transition-colors"
              aria-label="Back"
              data-testid="button-start-back"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <span className="text-xs font-display font-bold tracking-widest text-primary/70 uppercase">
            The Upper Room
          </span>
        </div>
        <button
          onClick={() => setShowAuth(true)}
          className="text-xs font-medium text-foreground/50 hover:text-foreground/80 transition-colors px-3 py-1.5 rounded-full border border-white/10 hover:border-white/20 backdrop-blur-sm"
          data-testid="button-start-signin"
        >
          {t('start.signIn', 'Sign In')}
        </button>
      </div>

      {/* Hero section */}
      <section className="relative flex flex-col items-center text-center px-6 pt-10 pb-20 min-h-[92svh] justify-center">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 20%, hsl(38 50% 55% / 0.12) 0%, transparent 70%)' }} />

        <div className="relative inline-block mb-9">
          <div className="absolute -inset-7 bg-primary/10 rounded-[2.5rem] blur-3xl" />
          <div className="absolute -inset-2 rounded-3xl bg-card/15 backdrop-blur-sm border border-primary/10" />
          <img
            src={APP_LOGO}
            alt="The Upper Room"
            className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        <h1
          className="font-display font-bold max-w-[320px] mb-8"
          data-testid="text-start-headline"
          style={{ lineHeight: 1.08 }}
        >
          <span
            className="block uppercase tracking-widest"
            style={{ fontSize: '0.95rem', color: 'hsl(44 65% 55% / 0.55)', letterSpacing: '0.25em', marginBottom: '0.6rem' }}
          >
            {t('start.headlinePre', 'STOP FALLING OFF.')}
          </span>
          <span
            className="block uppercase"
            style={{
              color: 'hsl(44 65% 60%)',
              fontWeight: 900,
              fontSize: 'clamp(3.2rem, 14vw, 4.2rem)',
              letterSpacing: '-0.01em',
              lineHeight: 0.95,
              textShadow: '0 0 60px hsl(44 65% 55% / 0.35), 0 0 120px hsl(44 65% 55% / 0.15)',
              marginBottom: '0.5rem',
            }}
          >
            {t('start.headlineAccent', '33 MINUTES')}
          </span>
          <span
            className="block uppercase tracking-wider"
            style={{ fontSize: '1.05rem', color: 'hsl(220 10% 90% / 0.70)', letterSpacing: '0.12em' }}
          >
            {t('start.headlinePost', 'WITH GOD. EVERY DAY.')}
          </span>
        </h1>

        <p
          className="text-[1.05rem] leading-relaxed text-foreground/85 font-medium mb-2 max-w-[260px]"
          style={{ letterSpacing: '0.01em' }}
          data-testid="text-start-subheadline"
        >
          {t('start.subheadline', 'Build a daily habit that actually sticks.')}
        </p>

        <p className="text-sm leading-snug text-foreground/45 mb-11 max-w-[240px]" data-testid="text-start-supporting-line">
          {t('start.supportingLine', 'Press play. We handle the rest.')}
        </p>

        <div className="flex flex-col items-center gap-3.5 w-full max-w-[320px]">
          <a
            ref={heroCTARef}
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('start_appstore_click')}
            className="flex items-center justify-center gap-3 w-full rounded-2xl py-[18px] text-[1.05rem] font-bold tracking-wide transition-all active:scale-[0.98]"
            style={{
              background: 'linear-gradient(145deg, hsl(44 72% 60%), hsl(44 65% 50%))',
              color: 'hsl(220 35% 8%)',
              boxShadow: '0 6px 32px hsl(44 65% 55% / 0.55), 0 1px 6px hsl(44 65% 55% / 0.30), inset 0 1px 0 hsl(44 80% 75% / 0.25)',
            }}
            data-testid="button-appstore-hero"
          >
            <AppleLogo size="lg" />
            {t('start.ctaHabit', 'Start My 33 Minutes')}
          </a>

          <button
            onClick={handleContinue}
            className="text-[11px] text-foreground/35 hover:text-foreground/55 transition-colors py-1.5 tracking-wide"
            data-testid="button-start-continue"
          >
            {t('start.continueWebApp', 'Continue to Web App')}
          </button>
        </div>

        <p className="mt-4 text-[11px] tracking-widest text-foreground/40 font-medium uppercase" data-testid="text-start-pill">
          {t('start.pillText', 'Free · No setup · Start in seconds')}
        </p>

        <div className="mt-7 flex flex-col items-center gap-3 w-full max-w-[260px]" data-testid="list-benefit-bullets">
          {[
            t('start.bullet1Body', 'Just press play'),
            t('start.bullet2Body', 'Listen and read along'),
            t('start.bullet3Body', 'Stay consistent every day'),
          ].map((b) => (
            <div
              key={b}
              className="flex items-center gap-3 w-full"
            >
              <div
                className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center"
                style={{ background: 'hsl(44 65% 55% / 0.12)', border: '1px solid hsl(44 65% 55% / 0.30)' }}
              >
                <span style={{ color: 'hsl(44 65% 62%)', fontSize: '0.6rem', fontWeight: 900 }}>✓</span>
              </div>
              <p className="text-[13px] leading-snug text-foreground/60 text-left">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature cards — DESIGNED FOR DAILY DEVOTION */}
      <section className="px-5 pb-14">
        <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-center mb-7"
          style={{ color: 'hsl(44 65% 55% / 0.45)' }}>
          {t('start.phoneLabel', 'Designed for daily devotion')}
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-sm mx-auto">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-2xl p-4 flex flex-col gap-3"
              style={{
                background: 'linear-gradient(145deg, hsl(220 35% 13% / 0.90), hsl(220 35% 10% / 0.80))',
                border: '1px solid hsl(44 65% 55% / 0.13)',
                backdropFilter: 'blur(16px)',
                boxShadow: '0 8px 32px hsl(220 35% 4% / 0.40), inset 0 1px 0 hsl(44 65% 70% / 0.05)',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: 'hsl(44 65% 55% / 0.10)',
                  border: '1px solid hsl(44 65% 55% / 0.22)',
                  boxShadow: '0 2px 10px hsl(44 65% 55% / 0.08)',
                }}
              >
                <Icon className="w-4 h-4" style={{ color: 'hsl(44 65% 64%)' }} />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-foreground/92 leading-tight mb-1.5">{title}</p>
                <p className="text-[11px] text-foreground/42 leading-snug">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Stop starting over — conviction block */}
      <section className="px-6 pb-16 flex flex-col items-center text-center">
        <div
          className="w-full max-w-[320px] rounded-2xl px-7 py-8 relative overflow-hidden"
          style={{
            background: 'linear-gradient(145deg, hsl(220 35% 12% / 0.85), hsl(220 35% 9% / 0.75))',
            border: '1px solid hsl(44 65% 55% / 0.13)',
            backdropFilter: 'blur(16px)',
            boxShadow: '0 16px 48px hsl(220 35% 4% / 0.50), inset 0 1px 0 hsl(44 65% 70% / 0.06)',
          }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'radial-gradient(ellipse 80% 50% at 50% 0%, hsl(44 65% 55% / 0.06) 0%, transparent 70%)' }}
          />
          <p
            className="text-xl font-display font-bold text-white/95 mb-4 tracking-tight relative"
            data-testid="text-stop-starting-over-title"
          >
            {t('start.stopStartingOverTitle', 'Stop starting over.')}
          </p>
          <p
            className="text-[13.5px] leading-[1.7] text-foreground/55 relative"
            data-testid="text-stop-starting-over-body"
          >
            {t('start.stopStartingOverBody', "Most people don't struggle with faith. They struggle with consistency. This gives you a simple daily rhythm you can actually keep.")}
          </p>
        </div>
      </section>

      {/* More than just listening — 3 pillars */}
      <section className="px-6 pb-16 flex flex-col items-center">
        <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-center mb-2"
          style={{ color: 'hsl(44 65% 55% / 0.45)' }}>
          {t('start.pillarsLabel', 'Inside the app')}
        </p>
        <h2 className="font-display font-bold text-white/90 text-center mb-8 text-[1.2rem] tracking-tight">
          {t('start.pillarsTitle', 'More than just listening')}
        </h2>
        <div className="flex flex-col gap-4 w-full max-w-[320px]">
          {[
            {
              icon: Target,
              label: t('start.pillar1Title', 'Stay consistent daily'),
              body: t('start.pillar1Body', 'A guided 33‑minute rhythm in the Word'),
            },
            {
              icon: Sun,
              label: t('start.pillar2Title', 'Stay present in church'),
              body: t('start.pillar2Body', 'Save verses live during service'),
            },
            {
              icon: Compass,
              label: t('start.pillar3Title', 'Go deeper personally'),
              body: t('start.pillar3Body', 'Ask, seek, and recognize what He shows you through scripture'),
            },
          ].map(({ icon: Icon, label, body }) => (
            <div
              key={label}
              className="flex items-start gap-4 rounded-2xl px-5 py-4"
              style={{
                background: 'hsl(220 35% 11% / 0.65)',
                border: '1px solid hsl(44 65% 55% / 0.10)',
                backdropFilter: 'blur(12px)',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                style={{
                  background: 'hsl(44 65% 55% / 0.10)',
                  border: '1px solid hsl(44 65% 55% / 0.20)',
                }}
              >
                <Icon className="w-4 h-4" style={{ color: 'hsl(44 65% 64%)' }} />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-foreground/90 leading-tight mb-1">{label}</p>
                <p className="text-[11.5px] text-foreground/45 leading-snug">{body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA section */}
      <section className="px-6 pb-12 flex flex-col items-center text-center">
        <p className="text-[10px] tracking-widest uppercase text-foreground/25 mb-7">
          {t('start.communityLine', 'Used in 8+ countries')}
        </p>
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('start_appstore_bottom')}
          className="flex items-center justify-center gap-3 rounded-2xl px-8 py-4 text-sm font-bold transition-all active:scale-[0.98]"
          style={{
            background: 'linear-gradient(145deg, hsl(44 72% 60%), hsl(44 65% 50%))',
            color: 'hsl(220 35% 8%)',
            boxShadow: '0 4px 24px hsl(44 65% 55% / 0.40), inset 0 1px 0 hsl(44 80% 75% / 0.20)',
          }}
          data-testid="button-appstore-bottom"
        >
          <AppleLogo />
          {t('start.ctaHabit', 'Start My 33 Minutes')}
        </a>
        <button
          onClick={handleContinue}
          className="mt-4 text-[11px] text-foreground/30 hover:text-foreground/50 transition-colors py-1 tracking-wide"
          data-testid="button-bottom-continue"
        >
          {t('start.continueWebApp', 'Continue to Web App')}
        </button>
        <p className="mt-8 text-[10px] text-foreground/18">
          &copy; {new Date().getFullYear()} The Upper Room
        </p>
      </section>

      {/* Sticky mobile bottom bar */}
      <div
        className={`md:hidden fixed bottom-0 left-0 right-0 z-50 transition-transform duration-300 ${stickyVisible ? 'translate-y-0' : 'translate-y-full'}`}
        style={{
          background: 'hsl(220 35% 8% / 0.96)',
          backdropFilter: 'blur(24px)',
          borderTop: '1px solid hsl(44 65% 55% / 0.10)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)',
        }}
      >
        <div className="px-4 pt-3 pb-1">
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('start_appstore_sticky')}
            className="flex items-center justify-center gap-3 w-full rounded-2xl py-4 text-base font-bold transition-all active:scale-[0.98]"
            style={{
              background: 'linear-gradient(145deg, hsl(44 72% 60%), hsl(44 65% 50%))',
              color: 'hsl(220 35% 8%)',
              boxShadow: '0 4px 20px hsl(44 65% 55% / 0.45), inset 0 1px 0 hsl(44 80% 75% / 0.20)',
            }}
            data-testid="button-appstore-sticky"
          >
            <AppleLogo size="lg" />
            {t('start.ctaHabit', 'Start My 33 Minutes')}
          </a>
          <button
            onClick={handleContinue}
            className="w-full text-center text-[10px] text-foreground/18 py-1.5"
          >
            {t('start.continueWebApp', 'Continue to Web App')}
          </button>
        </div>
      </div>
    </div>
  );
}
