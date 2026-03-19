import { useState } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import { trackEvent } from "@/lib/track";
import { savePlayerStateBeforeAuth } from "@/lib/auth-utils";

export default function StartPage() {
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
    <div className="min-h-screen text-foreground relative flex items-center justify-center overflow-hidden">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/85" />
      </div>

      <div className="w-full max-w-sm mx-auto px-6 py-12 text-center">
        <div className="relative inline-block mb-8">
          <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
          <img
            src={logoImage}
            alt="The Upper Room"
            className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        {step === 'entry' && (
          <div data-testid="section-entry">
            <h1 className="text-3xl font-display font-bold text-primary mb-12" data-testid="text-start-title">
              The Upper Room
            </h1>
            <Button
              className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={handleContinue}
              data-testid="button-start-continue"
            >
              Continue
            </Button>
          </div>
        )}

        {step === 'auth' && (
          <div data-testid="section-auth">
            <h2 className="text-xl font-semibold text-foreground mb-2" data-testid="text-auth-title">
              Sign in to continue
            </h2>
            <p className="text-sm text-muted-foreground mb-10">
              Your progress is saved to your account
            </p>
            <Button
              className="w-full py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={handleSignIn}
              data-testid="button-start-signin"
            >
              Sign In
            </Button>
            <button
              className="mt-5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors"
              onClick={() => setStep('entry')}
              data-testid="button-back-entry"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
