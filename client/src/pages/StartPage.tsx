import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { APP_LOGO } from "@/lib/logo";
import bgStars from "@assets/bible-stars.jpg";
import { trackEvent } from "@/lib/track";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, ChevronLeft, X, BookOpen, Headphones, Flame } from "lucide-react";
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

function PhoneMockup({ offset = 0, rotate = 0 }: { offset?: number; rotate?: number }) {
  return (
    <div
      style={{
        transform: `translateX(${offset}px) rotate(${rotate}deg)`,
        width: 160,
        height: 290,
        borderRadius: 28,
        border: '2px solid hsl(44 65% 55% / 0.25)',
        background: 'hsl(220 35% 8% / 0.95)',
        boxShadow: '0 24px 60px hsl(220 35% 4% / 0.7), 0 0 0 1px hsl(220 35% 20% / 0.3)',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <div style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', width: 44, height: 5, borderRadius: 3, background: 'hsl(220 35% 18%)' }} />
      <div style={{ paddingTop: 28, paddingLeft: 12, paddingRight: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'hsl(44 65% 55% / 0.2)', border: '1px solid hsl(44 65% 55% / 0.3)', flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <div style={{ height: 7, borderRadius: 4, background: 'hsl(44 65% 55% / 0.5)', marginBottom: 4, width: '70%' }} />
            <div style={{ height: 5, borderRadius: 4, background: 'hsl(220 35% 30%)', width: '50%' }} />
          </div>
        </div>
        <div style={{ height: 56, borderRadius: 12, background: 'hsl(220 35% 13%)', border: '1px solid hsl(44 65% 55% / 0.12)', padding: '8px 10px' }}>
          <div style={{ height: 6, borderRadius: 3, background: 'hsl(44 65% 55% / 0.6)', marginBottom: 6, width: '80%' }} />
          <div style={{ height: 5, borderRadius: 3, background: 'hsl(220 35% 28%)', marginBottom: 4, width: '100%' }} />
          <div style={{ height: 5, borderRadius: 3, background: 'hsl(220 35% 28%)', width: '65%' }} />
        </div>
        <div style={{ height: 40, borderRadius: 10, background: 'hsl(44 65% 55% / 0.15)', border: '1px solid hsl(44 65% 55% / 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid hsl(44 65% 55% / 0.7)', borderTopColor: 'transparent' }} />
          <div style={{ height: 6, borderRadius: 3, background: 'hsl(44 65% 55% / 0.5)', width: 60 }} />
        </div>
        {[90, 75, 60].map((w, i) => (
          <div key={i} style={{ height: 5, borderRadius: 3, background: 'hsl(220 35% 25%)', width: `${w}%` }} />
        ))}
        <div style={{ height: 48, borderRadius: 10, background: 'hsl(220 35% 13%)', border: '1px solid hsl(220 35% 20%)', marginTop: 4, padding: '8px 10px' }}>
          <div style={{ height: 5, borderRadius: 3, background: 'hsl(44 65% 55% / 0.35)', marginBottom: 5, width: '55%' }} />
          <div style={{ height: 5, borderRadius: 3, background: 'hsl(220 35% 28%)', marginBottom: 4, width: '100%' }} />
          <div style={{ height: 5, borderRadius: 3, background: 'hsl(220 35% 28%)', width: '80%' }} />
        </div>
      </div>
    </div>
  );
}


export default function StartPage() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();

  const FEATURES = [
    {
      icon: BookOpen,
      title: t('start.feature1Title', 'Daily Reading Plan'),
      desc: t('start.feature1Desc', '234 days from Genesis to Revelation'),
    },
    {
      icon: Headphones,
      title: t('start.feature2Title', 'Listen and Read Along'),
      desc: t('start.feature2Desc', 'Audio Scripture at your own pace'),
    },
    {
      icon: Flame,
      title: t('start.feature3Title', 'Build Consistency'),
      desc: t('start.feature3Desc', 'Streaks, progress, and community'),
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
      <section className="relative flex flex-col items-center text-center px-6 pt-10 pb-16 min-h-[92svh] justify-center">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 20%, hsl(38 50% 55% / 0.10) 0%, transparent 70%)' }} />

        <div className="relative inline-block mb-7">
          <div className="absolute -inset-6 bg-primary/8 rounded-[2.5rem] blur-3xl" />
          <div className="absolute -inset-1.5 rounded-3xl bg-card/15 backdrop-blur-sm border border-primary/12" />
          <img
            src={APP_LOGO}
            alt="The Upper Room"
            className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        <h1
          className="font-display font-bold tracking-tight max-w-[300px] mb-6"
          data-testid="text-start-headline"
        >
          <span className="block text-2xl leading-tight text-white/90 uppercase">
            {t('start.headlinePre', 'STOP FALLING OFF.')}
          </span>
          <span className="block text-2xl leading-tight uppercase mt-2">
            <span style={{ color: 'hsl(44 65% 60%)', fontWeight: 900, fontSize: '1.35em', letterSpacing: '0.01em' }}>
              {t('start.headlineAccent', '33 MINUTES')}
            </span>
            <span className="text-white/80"> {t('start.headlinePost', 'WITH GOD. EVERY DAY.')}</span>
          </span>
        </h1>

        <p
          className="text-base leading-snug text-foreground/80 font-medium mb-2 max-w-[260px]"
          data-testid="text-start-subheadline"
        >
          {t('start.subheadline', "You don't need more motivation. You need a rhythm.")}
        </p>

        <p className="text-sm leading-snug text-foreground/50 mb-10 max-w-[240px]" data-testid="text-start-supporting-line">
          {t('start.supportingLine', 'Just press play. We guide the rest.')}
        </p>

        <div className="flex flex-col items-center gap-3 w-full max-w-[320px]">
          <a
            ref={heroCTARef}
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('start_appstore_click')}
            className="flex items-center justify-center gap-3 w-full rounded-2xl py-5 text-lg font-bold tracking-wide transition-transform active:scale-[0.98]"
            style={{
              background: 'hsl(44 65% 55%)',
              color: 'hsl(220 35% 8%)',
              boxShadow: '0 8px 40px hsl(44 65% 55% / 0.60), 0 2px 8px hsl(44 65% 55% / 0.40)',
            }}
            data-testid="button-appstore-hero"
          >
            <AppleLogo size="lg" />
            {t('start.ctaHabit', 'Start Today')}
          </a>

          <button
            onClick={handleContinue}
            className="text-[11px] text-foreground/45 hover:text-foreground/65 transition-colors py-1"
            data-testid="button-start-continue"
          >
            {t('start.continueWebApp', 'Continue to Web App')}
          </button>
        </div>

        <p className="mt-3 text-[11px] tracking-wide text-foreground/45 font-medium" data-testid="text-start-pill">
          {t('start.pillText', 'Free. No setup. Start in seconds.')}
        </p>

        <p className="mt-4 text-[11px] leading-relaxed text-foreground/40 max-w-[220px]" data-testid="text-start-trust-line">
          {t('start.trustLine', 'Join others building a daily rhythm with God.')}
        </p>

        <div className="mt-6 flex flex-col items-start gap-2 max-w-[260px] w-full" data-testid="list-benefit-bullets">
          {[
            t('start.bullet1Body', 'No thinking. Just press play'),
            t('start.bullet2Body', 'Listen and read together'),
            t('start.bullet3Body', 'Stay consistent every day'),
          ].map((b) => (
            <p key={b} className="text-[12px] leading-snug text-foreground/65">
              <span style={{ color: 'hsl(44 65% 55% / 0.85)' }}>✓ </span>{b}
            </p>
          ))}
        </div>
      </section>

      {/* Feature cards */}
      <section className="px-5 pb-12">
        <div className="flex gap-3 overflow-x-auto pb-2 md:justify-center snap-x snap-mandatory scrollbar-none" style={{ scrollbarWidth: 'none' }}>
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="snap-start flex-shrink-0 w-[160px] md:w-52 rounded-2xl p-4 flex flex-col gap-3"
              style={{
                background: 'hsl(220 35% 11% / 0.8)',
                border: '1px solid hsl(44 65% 55% / 0.12)',
                backdropFilter: 'blur(12px)',
              }}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: 'hsl(44 65% 55% / 0.12)', border: '1px solid hsl(44 65% 55% / 0.2)' }}
              >
                <Icon className="w-4 h-4" style={{ color: 'hsl(44 65% 62%)' }} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground/90 leading-tight mb-1">{title}</p>
                <p className="text-xs text-foreground/45 leading-snug">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Phone preview section */}
      <section className="pb-16 px-6 flex flex-col items-center">
        <p className="text-[11px] font-medium tracking-widest uppercase text-foreground/25 mb-10">
          {t('start.phoneLabel', 'Designed for daily devotion')}
        </p>

        <div
          className="relative flex items-end justify-center"
          style={{ height: 320, width: '100%', maxWidth: 380 }}
        >
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'radial-gradient(ellipse 70% 50% at 50% 80%, hsl(44 65% 55% / 0.08) 0%, transparent 70%)',
            }}
          />
          <div style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(calc(-50% - 72px))' }}>
            <PhoneMockup offset={0} rotate={-5} />
          </div>
          <div style={{ position: 'absolute', bottom: 0, left: '50%', transform: 'translateX(calc(-50% + 40px))', zIndex: 2 }}>
            <PhoneMockup offset={0} rotate={3} />
          </div>
        </div>
      </section>

      {/* Stop starting over — below-fold conviction block */}
      <section className="px-8 pb-14 flex flex-col items-center text-center">
        <div
          className="max-w-[300px] rounded-2xl px-6 py-7"
          style={{
            background: 'hsl(220 35% 11% / 0.7)',
            border: '1px solid hsl(44 65% 55% / 0.10)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <p
            className="text-base font-display font-bold text-white/90 mb-3 tracking-tight"
            data-testid="text-stop-starting-over-title"
          >
            {t('start.stopStartingOverTitle', 'Stop starting over.')}
          </p>
          <p
            className="text-sm leading-relaxed text-foreground/55"
            data-testid="text-stop-starting-over-body"
          >
            {t('start.stopStartingOverBody', "Most people don't struggle with faith. They struggle with consistency. This gives you a simple daily rhythm you can actually keep.")}
          </p>
        </div>
      </section>

      {/* Bottom CTA section */}
      <section className="px-6 pb-10 flex flex-col items-center text-center">
        <p className="text-xs text-foreground/30 mb-8 max-w-[240px] leading-relaxed">
          {t('start.communityLine', 'Used in 8+ countries')}
        </p>
        <a
          href={APP_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => trackEvent('start_appstore_bottom')}
          className="hidden md:flex items-center justify-center gap-2.5 rounded-2xl px-8 py-4 text-sm font-bold"
          style={{
            background: 'hsl(44 65% 55%)',
            color: 'hsl(220 35% 8%)',
            boxShadow: '0 4px 20px hsl(44 65% 55% / 0.3)',
          }}
          data-testid="button-appstore-bottom"
        >
          <AppleLogo />
          {t('start.ctaHabit', 'Start Your ')}<span style={{ color: 'hsl(44 60% 88%)', fontWeight: 900 }}>33-Minute</span>{t('start.ctaHabitPost', ' Habit')}
        </a>
        <p className="mt-6 text-[10px] text-foreground/20">
          &copy; {new Date().getFullYear()} The Upper Room
        </p>
      </section>

      {/* Sticky mobile bottom bar */}
      <div
        className={`md:hidden fixed bottom-0 left-0 right-0 z-50 transition-transform duration-300 ${stickyVisible ? 'translate-y-0' : 'translate-y-full'}`}
        style={{
          background: 'hsl(220 35% 9% / 0.95)',
          backdropFilter: 'blur(20px)',
          borderTop: '1px solid hsl(44 65% 55% / 0.12)',
          paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 8px)',
        }}
      >
        <div className="px-4 pt-3 pb-1">
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('start_appstore_sticky')}
            className="flex items-center justify-center gap-3 w-full rounded-2xl py-4 text-base font-bold"
            style={{
              background: 'hsl(44 65% 55%)',
              color: 'hsl(220 35% 8%)',
              boxShadow: '0 4px 20px hsl(44 65% 55% / 0.45)',
            }}
            data-testid="button-appstore-sticky"
          >
            <AppleLogo size="lg" />
            {t('start.ctaHabit', 'Start Your ')}<span style={{ color: 'hsl(44 60% 88%)', fontWeight: 900 }}>33-Minute</span>{t('start.ctaHabitPost', ' Habit')}
          </a>
          <button
            onClick={handleContinue}
            className="w-full text-center text-[10px] text-foreground/15 py-1.5"
          >
            {t('start.continueWebApp', 'Continue to Web App')}
          </button>
        </div>
      </div>
    </div>
  );
}
