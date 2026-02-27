import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Headphones, Footprints } from "lucide-react";
import { Link } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export default function AboutUs() {
  const { t } = useTranslation();

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-8">
      <div className="text-center">
        <img
          src={logoImage}
          alt="The Upper Room"
          className="w-20 h-20 mx-auto rounded-2xl shadow-lg mb-4 object-cover"
          data-testid="img-about-logo"
        />
        <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-2" data-testid="text-about-title">
          The Upper Room
        </h1>
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 text-center">
        <p className="text-base sm:text-lg font-display font-bold text-primary italic" data-testid="text-about-verse">
          {t('about.drawNear')}
        </p>
        <p className="text-sm text-muted-foreground mt-1">-- James 4:8</p>
      </div>

      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-display font-bold text-foreground mb-2" data-testid="text-about-mission">
            {t('about.missionTitle', 'Our Mission')}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-about-mission-body">
            {t('about.missionParagraph')}
          </p>
        </div>

        <div>
          <h2 className="text-lg font-display font-bold text-foreground mb-2" data-testid="text-about-habit">
            {t('about.habitTitle', 'The Daily Habit')}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-about-habit-body">
            {t('about.habitParagraph')}
          </p>
        </div>

        <div>
          <h2 className="text-lg font-display font-bold text-foreground mb-2" data-testid="text-about-walks">
            {t('about.walksTitle', 'Local Walks')}
          </h2>
          <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-about-walks-body">
            {t('about.walksParagraph')}
          </p>
        </div>
      </div>

      <div className="text-center pt-2">
        <p className="text-xs text-primary/60 italic" data-testid="text-about-proverbs">
          {t('about.proverbsLine')}
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link href="/">
          <Button size="lg" className="w-56 gap-2 rounded-xl" data-testid="button-about-listen">
            <Headphones className="w-4 h-4" />
            {t('start.listenDaily')}
          </Button>
        </Link>
        <Link href="/events">
          <Button size="lg" variant="outline" className="w-56 gap-2 rounded-xl border-primary/20" data-testid="button-about-walks">
            <Footprints className="w-4 h-4" />
            {t('start.joinWalk')}
          </Button>
        </Link>
      </div>

      <div className="text-center pt-2">
        <p className="text-xs text-primary/50 font-medium tracking-widest" data-testid="text-hashtags-about">
          #FatherFirst #TheUpperRoom #UpperRoomCommunity
        </p>
      </div>
    </div>
  );
}
