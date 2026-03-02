import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import bibleCityImg from "@assets/bible-city.jpg";
import bibleWaterImg from "@assets/bible-water.jpg";
import bibleGardenImg from "@assets/bible-garden.jpg";
import bibleStarsImg from "@assets/bible-stars.jpg";
import { Headphones } from "lucide-react";
import { SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

const SUPPORTED_LANGS = ["en", "es", "it"] as const;

function PhotoBreak({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative rounded-2xl overflow-hidden my-2">
      <img src={src} alt={alt} className="w-full h-36 sm:h-44 object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-transparent to-background/30" />
    </div>
  );
}

export default function AboutUs() {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const langParam = params.get("lang");
    if (langParam && SUPPORTED_LANGS.includes(langParam as any) && langParam !== i18n.language) {
      i18n.changeLanguage(langParam);
      localStorage.setItem("i18nextLng", langParam);
    }
  }, []);

  const socialLinks = [
    { icon: SiFacebook, label: "Facebook", href: "https://www.facebook.com/profile.php?id=61588075568599" },
    { icon: SiInstagram, label: "Instagram", href: t('social.instagramUrl') },
    { icon: SiYoutube, label: "YouTube", href: "https://youtube.com/@theupperroomchannel" },
    { icon: SiTiktok, label: "TikTok", href: "https://www.tiktok.com/@upperroom.sa" },
  ];

  const buildsItems = t('about.buildsItems', { returnObjects: true }) as string[];
  const forYouItems = t('about.forYouItems', { returnObjects: true }) as string[];

  return (
    <div className="max-w-[680px] mx-auto px-5 sm:px-8 pb-24 md:pb-8">

      <section className="relative">
        <div className="relative rounded-2xl overflow-hidden my-4">
          <img src={heroImage} alt="Beach walk" className="w-full h-48 sm:h-64 object-cover" />
          <div className="absolute inset-0 bg-background/40" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
            <div className="relative inline-block mb-4">
              <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
              <img
                src={logoImage}
                alt="The Upper Room"
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
                data-testid="img-about-logo"
              />
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-white mb-2 leading-tight drop-shadow-lg" data-testid="text-about-title">
              The Upper Room
            </h1>
          </div>
        </div>
      </section>

      <section className="py-10 sm:py-12" data-testid="section-headline">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-3 text-center" data-testid="text-why-headline">
          {t('about.whyHeadline')}
        </h2>
        <p className="text-sm text-muted-foreground text-center mb-6">
          {t('about.whySubtext')}
        </p>
        <div className="max-w-lg mx-auto space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.whyBody1')}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.whyBody2')}
          </p>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-1">
            <p>{t('about.whyBody3')}</p>
            <p>{t('about.whyBody4')}</p>
            <p className="text-foreground font-medium">{t('about.whyBody5')}</p>
          </div>
        </div>
      </section>

      <PhotoBreak src={bibleCityImg} alt="Ancient city" />

      <section className="py-10 sm:py-12" data-testid="section-habits">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5 text-center" data-testid="text-habits-headline">
          {t('about.habitsHeadline')}
        </h2>
        <div className="max-w-lg mx-auto space-y-4">
          <div className="text-sm text-muted-foreground leading-relaxed space-y-1">
            <p>{t('about.habitsBody1')}</p>
            <p className="text-foreground font-medium">{t('about.habitsBody2')}</p>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.habitsBody3')}
          </p>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-1">
            <p>{t('about.habitsBody4')}</p>
            <p>{t('about.habitsBody5')}</p>
            <p>{t('about.habitsBody6')}</p>
            <p>{t('about.habitsBody7')}</p>
          </div>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-1">
            <p>{t('about.habitsBody8')}</p>
            <p className="text-foreground font-medium">{t('about.habitsBody9')}</p>
          </div>
        </div>
      </section>

      <PhotoBreak src={bibleWaterImg} alt="Still waters" />

      <section className="py-10 sm:py-12" data-testid="section-daily-practice">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5 text-center" data-testid="text-practice-headline">
          {t('about.practiceHeadline')}
        </h2>
        <div className="max-w-lg mx-auto space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.practiceBody1')}
          </p>
          <div className="text-sm text-foreground font-medium space-y-1">
            <p>{t('about.practiceStep1')}</p>
            <p>{t('about.practiceStep2')}</p>
            <p>{t('about.practiceStep3')}</p>
          </div>
          <div className="text-sm text-muted-foreground leading-relaxed space-y-1">
            <p>{t('about.practiceBody2')}</p>
            <p>{t('about.practiceBody3')}</p>
          </div>
          <p className="text-sm text-foreground font-medium">
            {t('about.practiceBody4')}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.practiceBody5')}
          </p>
        </div>
      </section>

      <PhotoBreak src={bibleGardenImg} alt="Garden path" />

      <section className="py-10 sm:py-12" data-testid="section-builds">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5 text-center" data-testid="text-builds-headline">
          {t('about.buildsHeadline')}
        </h2>
        <div className="max-w-lg mx-auto">
          <ul className="space-y-2.5 mb-4">
            {Array.isArray(buildsItems) && buildsItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <span className="text-primary mt-0.5">&#8226;</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-foreground font-medium text-center">
            {t('about.buildsClosing')}
          </p>
        </div>
      </section>

      <section className="py-10 sm:py-12" data-testid="section-for-you">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5 text-center" data-testid="text-foryou-headline">
          {t('about.forYouHeadline')}
        </h2>
        <div className="max-w-lg mx-auto">
          <ul className="space-y-2.5">
            {Array.isArray(forYouItems) && forYouItems.map((item, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                <span className="text-primary mt-0.5">&#8226;</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <PhotoBreak src={bibleStarsImg} alt="Night sky" />

      <section className="py-10 sm:py-12 text-center" data-testid="section-future">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5" data-testid="text-future-headline">
          {t('about.futureHeadline')}
        </h2>
        <div className="max-w-lg mx-auto space-y-4">
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.futureBody1')}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {t('about.futureBody2')}
          </p>
          <p className="text-sm text-foreground font-medium">
            {t('about.futureBody3')}
          </p>
        </div>
      </section>

      <section className="py-10 sm:py-12 text-center" data-testid="section-cta">
        <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5" data-testid="text-cta-headline">
          {t('about.ctaHeadline')}
        </h2>
        <div className="max-w-lg mx-auto space-y-1 mb-8">
          <p className="text-sm text-muted-foreground">{t('about.ctaBody1')}</p>
          <p className="text-sm text-muted-foreground">{t('about.ctaBody2')}</p>
          <p className="text-sm text-muted-foreground">{t('about.ctaBody3')}</p>
          <p className="text-sm text-foreground font-medium">{t('about.ctaBody4')}</p>
        </div>
        <div className="max-w-[260px] mx-auto">
          <a href="/" className="block">
            <Button
              className="w-full gap-2 py-4 text-sm font-semibold rounded-full shadow-lg shadow-primary/20"
              size="lg"
              data-testid="button-start-listening"
            >
              <Headphones className="w-4 h-4" />
              {t('about.ctaButton')}
            </Button>
          </a>
        </div>
      </section>

      <section className="pb-8">
        <div className="flex items-center justify-center gap-5 mb-5">
          {socialLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground/60 hover:text-primary transition-colors"
              data-testid={`link-social-${link.label.toLowerCase()}`}
            >
              <link.icon className="w-4 h-4" />
            </a>
          ))}
        </div>

        <div className="text-center mb-4">
          <p className="text-xs text-primary/50 font-medium tracking-widest" data-testid="text-hashtags-about">
            #FatherFirst #TheUpperRoom #UpperRoomCommunity
          </p>
        </div>

        <div className="bg-primary/5 border border-primary/15 rounded-2xl p-5 max-w-lg mx-auto mb-6">
          <p className="text-base sm:text-lg font-display font-bold text-primary italic" data-testid="text-about-verse">
            {t('about.drawNear')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">James 4:8</p>
        </div>
      </section>

      <footer className="border-t border-border/10 py-5 text-center">
        <p className="text-[11px] text-muted-foreground/50" data-testid="text-footer-tagline">
          {t('about.footerTagline')}
        </p>
      </footer>
    </div>
  );
}
