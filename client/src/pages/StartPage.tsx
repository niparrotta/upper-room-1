import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocation } from "wouter";
import { APP_LOGO } from "@/lib/logo";
import bgStars from "@assets/bible-stars.jpg";
import { trackEvent } from "@/lib/track";
import { triggerLogin } from "@/lib/auth-utils";
import { useTranslation } from "react-i18next";
import { Loader2, AlertCircle, ChevronLeft } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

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
}

function EmailAuthForm({ onSuccess }: EmailFormProps) {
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
          style={{
            background: 'hsl(var(--card) / 0.60)',
            borderColor: 'hsl(var(--primary) / 0.25)',
          }}
        >
          <p className="font-semibold text-foreground/90 mb-2">{t('start.oneMoreStep', 'One more step')}</p>
          <p className="text-foreground/65">
            {t('start.mobilePasswordNote', 'Your account was created with Replit. To sign in on the app, visit upperroomlearning.com in your browser, sign in, go to Settings, and set a Mobile App Password. Then return here to sign in.')}
          </p>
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
    </div>
  );
}

export default function StartPage() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const [native, setNative] = useState(false);
  const [canGoBack, setCanGoBack] = useState(false);

  useEffect(() => {
    setNative(isNativePlatform());
    // Show back button only when the user navigated from within the app.
    // AppLayout sets this sessionStorage key when any in-app page mounts,
    // so it reliably reflects whether the user has an in-app history entry.
    setCanGoBack(sessionStorage.getItem('app_has_history') === '1');
  }, []);

  const handleBack = () => {
    if (canGoBack) {
      window.history.back();
    } else {
      navigate('/');
    }
  };

  const handleSignIn = () => {
    trackEvent('start_signin');
    triggerLogin('/');
  };

  const handleContinue = () => {
    trackEvent('start_continue_guest');
    navigate('/');
  };

  return (
    <div className="min-h-screen text-foreground flex flex-col items-center justify-center overflow-hidden px-6 relative">

      {canGoBack && (
        <button
          onClick={handleBack}
          className="absolute top-4 left-4 z-20 flex items-center justify-center w-10 h-10 rounded-full text-foreground/60 hover:text-foreground/90 hover:bg-white/10 transition-colors"
          aria-label={t('common.back', 'Back')}
          data-testid="button-start-back"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
      )}

      <div
        className="fixed inset-0 -z-10"
        style={{
          backgroundImage: `url(${bgStars})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
      <div
        className="fixed inset-0 -z-10"
        style={{
          background: 'linear-gradient(to bottom, hsl(220 35% 6% / 0.35) 0%, hsl(220 35% 10% / 0.28) 100%)',
        }}
      />

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 70% 50% at 50% 0%, hsl(38 50% 55% / 0.13) 0%, transparent 65%)',
        }}
      />

      <div className="w-full max-w-xs flex flex-col items-center relative z-10">

        <div className="relative inline-block mb-6">
          <div className="absolute -inset-5 bg-primary/10 rounded-[2rem] blur-2xl" />
          <div className="absolute -inset-1.5 rounded-3xl bg-card/20 backdrop-blur-sm border border-primary/10" />
          <img
            src={APP_LOGO}
            alt={t('common.appName')}
            className="relative w-24 h-24 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/25"
            data-testid="img-start-logo"
          />
        </div>

        <h1
          className="text-3xl font-display font-bold text-primary mb-2 tracking-wide text-center"
          data-testid="text-start-title"
        >
          {t('common.appName', 'THE UPPER ROOM')}
        </h1>

        <p
          className="font-serif italic text-base text-foreground/55 mb-1 tracking-wide text-center"
          data-testid="text-start-subtitle"
        >
          {t('start.tagline', 'Be still. Enter.')}
        </p>

        <p
          className="font-serif italic text-sm text-foreground/28 mb-10 tracking-wide text-center"
          data-testid="text-start-whisper"
        >
          {t('start.whisper', 'Come as you are')}
        </p>

        <div className="w-full space-y-3">
          {native ? (
            <EmailAuthForm onSuccess={() => navigate('/')} />
          ) : (
            <Button
              className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/25"
              size="lg"
              onClick={handleSignIn}
              data-testid="button-start-signin"
            >
              {t('nav.signIn', 'Sign In')}
            </Button>
          )}

          <Button
            variant="outline"
            className="w-full py-6 text-base font-medium rounded-2xl bg-card/30 backdrop-blur-sm border-primary/20 text-foreground/70 hover:bg-card/50 hover:border-primary/40 hover:text-foreground/90 transition-colors"
            size="lg"
            onClick={handleContinue}
            data-testid="button-start-continue"
          >
            {t('start.continueReading', "Continue to Today's Reading")}
          </Button>
        </div>

        <p
          className="mt-5 text-xs text-muted-foreground/35 text-center"
          data-testid="text-start-hint"
        >
          {t('start.progressHint', 'Your progress saves when you sign in')}
        </p>

      </div>
    </div>
  );
}
