import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import bibleCityImg from "@assets/bible-city.jpg";
import bibleWaterImg from "@assets/bible-water.jpg";
import bibleGardenImg from "@assets/bible-garden.jpg";
import bibleStarsImg from "@assets/bible-stars.jpg";
import { MapPin, Mail, Headphones, Clock, Users, BookOpen, Heart, Footprints } from "lucide-react";
import { SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

const SUPPORTED_LANGS = ["en", "es", "it"] as const;

function GlowOrb({ className }: { className: string }) {
  return <div className={`absolute rounded-full blur-3xl opacity-20 pointer-events-none ${className}`} />;
}

function PhotoBreak({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative rounded-2xl overflow-hidden my-2">
      <img src={src} alt={alt} className="w-full h-36 sm:h-44 object-cover" />
      <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-transparent to-background/30" />
    </div>
  );
}

export default function LandingPage() {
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
    { icon: SiInstagram, label: "Instagram", href: "https://www.instagram.com/theupperroom.sa" },
    { icon: SiYoutube, label: "YouTube", href: "https://youtube.com/@theupperroomchannel" },
    { icon: SiTiktok, label: "TikTok", href: "https://www.tiktok.com/@upperroom.sa" },
  ];

  return (
    <div className="min-h-screen text-foreground relative overflow-x-hidden">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/85" />
      </div>

      <section className="relative">
        <GlowOrb className="w-72 h-72 bg-primary/40 -top-20 left-1/2 -translate-x-1/2" />

        <div className="flex flex-col items-center px-4 sm:px-6 pt-6 sm:pt-8">
          <p className="text-xs text-muted-foreground/70 mb-3 font-medium tracking-widest uppercase">
            Choose Your Language / Elige tu idioma / Scegli la lingua
          </p>
          <div className="flex gap-2.5" data-testid="language-selector">
            {SUPPORTED_LANGS.map((lang) => (
              <Button
                key={lang}
                variant={i18n.language === lang ? "default" : "outline"}
                size="sm"
                className={`px-4 py-2 text-sm font-semibold rounded-full transition-all ${
                  i18n.language === lang
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                    : "bg-transparent border-primary/20 hover:bg-primary/10 hover:border-primary/40 text-muted-foreground"
                }`}
                onClick={() => {
                  i18n.changeLanguage(lang);
                  localStorage.setItem("i18nextLng", lang);
                  document.documentElement.lang = lang;
                }}
                data-testid={`select-lang-${lang}`}
              >
                {lang === "en" ? "English" : lang === "es" ? "Español" : "Italiano"}
              </Button>
            ))}
          </div>
        </div>

        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 pt-8 pb-6 sm:pt-14 sm:pb-10 text-center">
          <div className="relative inline-block mb-5">
            <div className="absolute -inset-3 bg-primary/10 rounded-3xl blur-xl" />
            <img
              src={logoImage}
              alt="The Upper Room"
              className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shadow-2xl object-cover ring-2 ring-primary/20"
              data-testid="img-landing-logo"
            />
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-primary mb-4 leading-tight" data-testid="text-landing-title">
            The Upper Room
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto leading-relaxed" data-testid="text-landing-subtitle">
            {t('landing.heroSubtitle')}
          </p>
        </div>
      </section>

      <div className="max-w-[680px] mx-auto px-5 sm:px-8">

        <section className="py-14 sm:py-16 text-center" data-testid="section-how-we-build">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-2 leading-snug max-w-md mx-auto">
            {t('landing.howWeBuildTitle')}
          </h2>
          <p className="text-lg sm:text-xl font-display font-bold text-primary mb-6">
            {t('landing.howWeBuildTitle2')}
          </p>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg mx-auto">
            {t('landing.howWeBuildAnswer')}
          </p>
        </section>

        <PhotoBreak src={bibleCityImg} alt="Ancient city" />

        <section className="py-14 sm:py-16 text-center" data-testid="section-about">
          <div className="bg-primary/5 border border-primary/15 rounded-2xl p-5 sm:p-6 mb-10 max-w-lg mx-auto">
            <p className="text-base sm:text-lg font-display font-bold text-primary italic" data-testid="text-about-verse">
              {t('about.drawNear')}
            </p>
            <p className="text-xs text-muted-foreground mt-1">-- James 4:8</p>
          </div>

          <div className="space-y-6 text-left max-w-lg mx-auto">
            <div>
              <h2 className="text-base sm:text-lg font-display font-bold text-foreground mb-1.5" data-testid="text-about-mission">
                {t('about.missionTitle', 'Our Mission')}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('about.missionParagraph')}
              </p>
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-display font-bold text-foreground mb-1.5" data-testid="text-about-habit">
                {t('about.habitTitle', 'The Daily Habit')}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('about.habitParagraph')}
              </p>
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-display font-bold text-foreground mb-1.5" data-testid="text-about-walks">
                {t('about.walksTitle', 'Local Walks')}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {t('about.walksParagraph')}
              </p>
            </div>
          </div>
          <p className="text-xs text-primary/50 italic mt-6" data-testid="text-about-proverbs">
            {t('about.proverbsLine')}
          </p>
        </section>

        <PhotoBreak src={bibleCityImg} alt="Ancient city" />

        <section className="py-14 sm:py-16 text-center" data-testid="section-1">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-5">
            {t('landing.s1Headline')}
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg mx-auto">
            {t('landing.s1Body4')}
          </p>
        </section>

        <section className="py-14 sm:py-16 relative" data-testid="section-2">
          <GlowOrb className="w-56 h-56 bg-primary/20 -left-28 top-1/3" />
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-10 text-center">
            {t('landing.s2Headline')}
          </h2>
          <div className="space-y-6">
            {[
              { icon: Heart, title: t('landing.s2PresenceTitle'), text: t('landing.s2PresenceText') },
              { icon: Clock, title: t('landing.s2TimeTitle'), text: t('landing.s2TimeText') },
              { icon: Footprints, title: t('landing.s2ConsistencyTitle'), text: t('landing.s2ConsistencyText') },
            ].map((block) => (
              <div key={block.title} className="flex gap-4 items-start p-4 rounded-xl bg-card/30 backdrop-blur-sm border border-primary/8">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <block.icon className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-display font-bold text-primary mb-1">
                    {block.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {block.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <PhotoBreak src={bibleWaterImg} alt="Still waters" />

        <section className="py-14 sm:py-16 relative" data-testid="section-3">
          <GlowOrb className="w-40 h-40 bg-primary/25 -right-20 bottom-10" />
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-2 text-center">
            {t('landing.s3Headline')}
          </h2>
          <p className="text-sm text-muted-foreground text-center mb-10 max-w-md mx-auto">
            {t('landing.s3Subheadline')}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { icon: Users, title: t('landing.s3ProfileTitle'), text: t('landing.s3ProfileText') },
              { icon: BookOpen, title: t('landing.s3RhythmTitle'), text: t('landing.s3RhythmText') },
              { icon: Footprints, title: t('landing.s3WalksTitle'), text: t('landing.s3WalksText') },
            ].map((block) => (
              <div key={block.title} className="text-center p-5 rounded-2xl bg-card/40 backdrop-blur-sm border border-primary/10">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/15 flex items-center justify-center mx-auto mb-3">
                  <block.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-sm font-display font-bold text-foreground mb-2">
                  {block.title}
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {block.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-primary/60 italic text-center mt-10 max-w-sm mx-auto leading-relaxed">
            {t('landing.s3FootNote')}
          </p>
        </section>

        <PhotoBreak src={bibleGardenImg} alt="Garden path" />

        <section className="py-14 sm:py-16 text-center" data-testid="section-4">
          <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-10">
            {t('landing.s4Headline')}
          </h2>
          <div className="max-w-sm mx-auto space-y-5 text-left">
            {[
              { step: "1", text: t('landing.s4Step1') },
              { step: "2", text: t('landing.s4Step2') },
              { step: "3", text: t('landing.s4Step3') },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-3.5">
                <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold flex-shrink-0">
                  {item.step}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed pt-1">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-xs text-primary/50 italic mt-8">
            {t('landing.s4FootNote')}
          </p>
        </section>

        <PhotoBreak src={bibleStarsImg} alt="Night sky" />

        <section className="py-14 sm:py-16 relative" data-testid="section-5">
          <GlowOrb className="w-64 h-64 bg-primary/30 left-1/2 -translate-x-1/2 top-0" />
          <div className="relative text-center">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-3">
              {t('landing.s5Headline')}
            </h2>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {t('landing.s5Body')}
            </p>
          </div>
        </section>

        <section className="py-10 sm:py-14 text-center" data-testid="section-cta">
          <div className="max-w-[260px] mx-auto space-y-2.5">
            <a href="/api/login" className="block">
              <Button
                className="w-full gap-2 py-4 text-sm font-semibold rounded-full shadow-lg shadow-primary/20"
                size="lg"
                data-testid="button-create-account"
              >
                <Mail className="w-4 h-4" />
                {t('landing.s5PrimaryBtn')}
              </Button>
            </a>
            <a href="/" className="block">
              <Button
                variant="outline"
                className="w-full gap-2 py-4 text-sm font-semibold rounded-full border-primary/20 hover:bg-primary/10"
                size="lg"
                data-testid="button-start-listening"
              >
                <Headphones className="w-4 h-4" />
                {t('landing.startListening')}
              </Button>
            </a>
            <a href="/events" className="block">
              <Button
                variant="outline"
                className="w-full gap-2 py-4 text-sm font-semibold rounded-full border-primary/20 hover:bg-primary/10"
                size="lg"
                data-testid="button-find-walk"
              >
                <MapPin className="w-4 h-4" />
                {t('landing.ourEvents')}
              </Button>
            </a>
          </div>
          <p className="text-xs text-muted-foreground/60 mt-4">
            {t('landing.s5SmallText')}
          </p>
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
            <p className="text-xs text-primary/50 font-medium tracking-widest" data-testid="text-hashtags-landing">
              #FatherFirst #TheUpperRoom #UpperRoomCommunity
            </p>
          </div>

          <div className="text-center space-y-1 mb-6">
            <p className="text-[11px] text-primary/40 italic" data-testid="text-james-verse">
              "{t('landing.heroQuote1')}" — {t('landing.heroQuote1Ref')}
            </p>
            <p className="text-[11px] text-primary/40 italic" data-testid="text-romans12-verse">
              "{t('landing.heroQuote2')}" — {t('landing.heroQuote2Ref')}
            </p>
          </div>
        </section>

        <footer className="border-t border-border/10 py-5 text-center">
          <p className="text-[11px] text-muted-foreground/50" data-testid="text-footer-tagline">
            {t('landing.footerTagline')}
          </p>
        </footer>
      </div>
    </div>
  );
}
