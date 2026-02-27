import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import { Bell, Calendar, Headphones, Check } from "lucide-react";
import { SiWhatsapp, SiInstagram } from "react-icons/si";
import { trackEvent } from "@/lib/track";

const WHATSAPP_NUMBER = "18458006491";

export default function WalksPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen text-foreground relative overflow-hidden">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/85" />
      </div>

      <div className="w-full max-w-lg mx-auto px-6 py-12">
        <div className="text-center mb-10">
          <div className="relative inline-block mb-5">
            <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
            <img
              src={logoImage}
              alt="The Upper Room"
              className="relative w-16 h-16 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
              data-testid="img-walks-logo"
            />
          </div>

          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-4 leading-tight" data-testid="text-walks-headline">
            {t('walks.headline')}
          </h1>
        </div>

        <div className="space-y-3 mb-10 max-w-xs mx-auto">
          {[
            t('walks.bullet1'),
            t('walks.bullet2'),
            t('walks.bullet3'),
            t('walks.bullet4'),
          ].map((item) => (
            <div key={item} className="flex items-center gap-3">
              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Check className="w-3.5 h-3.5 text-primary" />
              </div>
              <p className="text-sm text-muted-foreground">{item}</p>
            </div>
          ))}
        </div>

        <div className="max-w-xs mx-auto space-y-3 mb-4">
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t('walks.whatsappMessage'))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button
              className="w-full gap-3 py-5 text-sm font-semibold rounded-2xl shadow-lg shadow-primary/20"
              size="lg"
              onClick={() => trackEvent('walks_get_reminders_whatsapp')}
              data-testid="button-walks-reminders-whatsapp"
            >
              <SiWhatsapp className="w-5 h-5" />
              {t('walks.getReminders')}
            </Button>
          </a>

          <a
            href="https://www.instagram.com/theupperroom.sa"
            target="_blank"
            rel="noopener noreferrer"
            className="block"
          >
            <Button
              variant="outline"
              className="w-full gap-3 py-5 text-sm font-semibold rounded-2xl border-primary/20 hover:bg-primary/10"
              size="lg"
              onClick={() => trackEvent('walks_get_reminders_instagram')}
              data-testid="button-walks-reminders-instagram"
            >
              <SiInstagram className="w-5 h-5" />
              {t('walks.followInstagram')}
            </Button>
          </a>
        </div>

        <div className="max-w-xs mx-auto mb-12">
          <a href="/events" className="block">
            <Button
              variant="ghost"
              className="w-full gap-3 py-5 text-sm font-semibold rounded-2xl hover:bg-primary/5"
              size="lg"
              onClick={() => trackEvent('walks_see_next_walk')}
              data-testid="button-walks-see-details"
            >
              <Calendar className="w-4 h-4" />
              {t('walks.seeNextWalk')}
            </Button>
          </a>
        </div>

        <div className="border-t border-border/20 pt-8 text-center">
          <p className="text-sm text-muted-foreground mb-3" data-testid="text-walks-online-cta">
            {t('walks.onlineInstead')}
          </p>
          <a href="/" className="inline-block">
            <Button
              variant="outline"
              className="gap-2 rounded-full border-primary/20 hover:bg-primary/10"
              size="sm"
              onClick={() => trackEvent('walks_listen_daily_cta')}
              data-testid="button-walks-listen-daily"
            >
              <Headphones className="w-4 h-4" />
              {t('start.listenDaily')}
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}
