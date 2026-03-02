import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import { Headphones, LogIn } from "lucide-react";
import { trackEvent } from "@/lib/track";
import { getLoginUrl } from "@/lib/auth-utils";

export default function StartPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen text-foreground relative flex items-center justify-center overflow-hidden">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/85" />
      </div>

      <div className="w-full max-w-sm mx-auto px-6 py-12 text-center">
        <div className="relative inline-block mb-6">
          <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
          <img
            src={logoImage}
            alt="The Upper Room"
            className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
            data-testid="img-start-logo"
          />
        </div>

        <h1 className="text-3xl sm:text-4xl font-display font-bold text-primary mb-3" data-testid="text-start-title">
          The Upper Room
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mb-12" data-testid="text-start-subtitle">
          {t('start.subtitle')}
        </p>

        <div className="space-y-4">
          <div>
            <a href="/" className="block">
              <Button
                className="w-full gap-3 py-6 text-base font-semibold rounded-2xl shadow-lg shadow-primary/20"
                size="lg"
                onClick={() => trackEvent('start_listen')}
                data-testid="button-start-listening"
              >
                <Headphones className="w-5 h-5" />
                {t('start.startListening', 'Start Listening')}
              </Button>
            </a>
            <p className="text-xs text-muted-foreground/70 mt-2" data-testid="text-listen-helper">
              {t('start.listenHelper')}
            </p>
          </div>

          <div>
            <a href={getLoginUrl()} className="block">
              <Button
                variant="outline"
                className="w-full gap-3 py-6 text-base font-semibold rounded-2xl border-primary/20 hover:bg-primary/10"
                size="lg"
                onClick={() => trackEvent('start_signin')}
                data-testid="button-start-signin"
              >
                <LogIn className="w-5 h-5" />
                {t('start.signIn', 'Sign In')}
              </Button>
            </a>
            <p className="text-xs text-muted-foreground/70 mt-2" data-testid="text-signin-helper">
              {t('start.signInHelper', 'Track your progress and save your place')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
