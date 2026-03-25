import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { trackEvent } from "@/lib/track";
import { savePlayerStateBeforeAuth } from "@/lib/auth-utils";
import { useTranslation } from "react-i18next";

export default function StartPage() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();

  const handleSignIn = () => {
    trackEvent('start_signin');
    savePlayerStateBeforeAuth();
    window.location.href = `/api/login?returnTo=${encodeURIComponent('/')}`;
  };

  const handleContinue = () => {
    trackEvent('start_continue_guest');
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center overflow-hidden px-6">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 0%, hsl(var(--primary) / 0.08) 0%, transparent 70%)',
        }}
      />

      <div className="w-full max-w-sm flex flex-col items-center relative z-10">

        {/* App icon */}
        <div className="relative inline-block mb-8">
          <div className="absolute -inset-4 bg-primary/8 rounded-3xl blur-2xl" />
          <img
            src={logoImage}
            alt={t('common.appName')}
            className="relative w-24 h-24 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        {/* Title */}
        <h1
          className="text-3xl font-display font-bold text-primary mb-2 tracking-wide text-center"
          data-testid="text-start-title"
        >
          {t('common.appName', 'THE UPPER ROOM')}
        </h1>

        {/* Subtitle */}
        <p
          className="text-sm text-muted-foreground/60 mb-1.5 tracking-widest text-center"
          data-testid="text-start-subtitle"
        >
          {t('start.tagline', 'Be still. Enter.')}
        </p>

        {/* Whisper line */}
        <p
          className="text-xs text-muted-foreground/35 mb-14 tracking-wide text-center"
          data-testid="text-start-whisper"
        >
          {t('start.whisper', 'Come as you are')}
        </p>

        {/* Buttons */}
        <div className="w-full space-y-3">
          <Button
            className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
            size="lg"
            onClick={handleSignIn}
            data-testid="button-start-signin"
          >
            {t('nav.signIn', 'Sign In')}
          </Button>

          <Button
            variant="outline"
            className="w-full py-6 text-base font-medium rounded-2xl border-foreground/20 text-foreground/65 hover:text-foreground/85 hover:bg-primary/5 hover:border-primary/30 transition-colors"
            size="lg"
            onClick={handleContinue}
            data-testid="button-start-continue"
          >
            {t('start.continueReading', "Continue to Today's Reading")}
          </Button>
        </div>

        {/* Hint text */}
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
