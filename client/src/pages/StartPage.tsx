import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import bgStars from "@assets/bible-stars.jpg";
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
    <div className="min-h-screen text-foreground flex flex-col items-center justify-center overflow-hidden px-6 relative">

      {/* App-wide starfield background — same as every other screen */}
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
          background: 'linear-gradient(to bottom, hsl(220 35% 6% / 0.93) 0%, hsl(220 35% 10% / 0.87) 100%)',
        }}
      />

      {/* Gold radial glow from top — matches in-app depth */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(ellipse 70% 50% at 50% 0%, hsl(38 50% 55% / 0.13) 0%, transparent 65%)',
        }}
      />

      <div className="w-full max-w-xs flex flex-col items-center relative z-10">

        {/* App icon */}
        <div className="relative inline-block mb-6">
          <div className="absolute -inset-5 bg-primary/10 rounded-[2rem] blur-2xl" />
          <div className="absolute -inset-1.5 rounded-3xl bg-card/20 backdrop-blur-sm border border-primary/10" />
          <img
            src={logoImage}
            alt={t('common.appName')}
            className="relative w-24 h-24 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/25"
            data-testid="img-start-logo"
          />
        </div>

        {/* Title — Cinzel Decorative, matches in-app h1 */}
        <h1
          className="text-3xl font-display font-bold text-primary mb-2 tracking-wide text-center"
          data-testid="text-start-title"
        >
          {t('common.appName', 'THE UPPER ROOM')}
        </h1>

        {/* Subtitle — Cormorant Garamond for elegance, italic like in-app serif text */}
        <p
          className="font-serif italic text-base text-foreground/55 mb-1 tracking-wide text-center"
          data-testid="text-start-subtitle"
        >
          {t('start.tagline', 'Be still. Enter.')}
        </p>

        {/* Whisper line — same font, softer */}
        <p
          className="font-serif italic text-sm text-foreground/28 mb-12 tracking-wide text-center"
          data-testid="text-start-whisper"
        >
          {t('start.whisper', 'Come as you are')}
        </p>

        {/* Buttons */}
        <div className="w-full space-y-3">

          {/* Primary — gold, exactly as used throughout the app */}
          <Button
            className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/25"
            size="lg"
            onClick={handleSignIn}
            data-testid="button-start-signin"
          >
            {t('nav.signIn', 'Sign In')}
          </Button>

          {/* Secondary — glass card style matching app's translucent UI panels */}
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

        {/* Hint — faint, exactly like other in-app micro-copy */}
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
