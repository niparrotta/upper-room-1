import { useState } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { trackEvent } from "@/lib/track";
import { savePlayerStateBeforeAuth } from "@/lib/auth-utils";
import { useTranslation } from "react-i18next";

export default function StartPage() {
  const { t } = useTranslation();
  const [step, setStep] = useState<'entry' | 'auth'>('entry');

  const handleContinue = () => {
    trackEvent('start_continue');
    setStep('auth');
  };

  const handleSignIn = () => {
    trackEvent('start_signin');
    savePlayerStateBeforeAuth();
    window.location.href = `/api/login?returnTo=${encodeURIComponent('/')}`;
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex items-center justify-center overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, hsl(var(--primary) / 0.08) 0%, transparent 70%)',
        }}
      />

      <div className="w-full max-w-sm mx-auto px-6 py-16 text-center relative z-10">
        <div className="relative inline-block mb-10">
          <div className="absolute -inset-4 bg-primary/8 rounded-3xl blur-2xl" />
          <img
            src={logoImage}
            alt={t('common.appName')}
            className="relative w-24 h-24 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        {step === 'entry' && (
          <div data-testid="section-entry">
            <h1
              className="text-3xl font-display font-bold text-primary mb-3"
              data-testid="text-start-title"
            >
              {t('common.appName')}
            </h1>
            <p className="text-sm text-muted-foreground/60 mb-14 tracking-wide">
              {t('start.tagline', 'Walk in the Word daily')}
            </p>
            <Button
              className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={handleContinue}
              data-testid="button-start-continue"
            >
              {t('onboarding.continue', 'Continue')}
            </Button>
          </div>
        )}

        {step === 'auth' && (
          <div data-testid="section-auth">
            <h2
              className="text-xl font-semibold text-foreground mb-2"
              data-testid="text-auth-title"
            >
              {t('start.signInTitle', 'Sign in to continue')}
            </h2>
            <p className="text-sm text-muted-foreground/60 mb-12">
              {t('start.signInSubtitle', 'Your progress is saved to your account')}
            </p>
            <Button
              className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={handleSignIn}
              data-testid="button-start-signin"
            >
              {t('nav.signIn', 'Sign In')}
            </Button>
            <button
              className="mt-6 text-xs text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              onClick={() => setStep('entry')}
              data-testid="button-back-entry"
            >
              {t('start.back', 'Back')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
