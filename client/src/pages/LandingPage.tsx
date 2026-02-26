import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import { MapPin, Mail } from "lucide-react";
import { SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

const SUPPORTED_LANGS = ["en", "es", "it"] as const;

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
    <div className="min-h-screen text-foreground relative">
      <div className="fixed inset-0 -z-10">
        <img src={heroImage} alt="" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-background/80" />
      </div>

      <section className="relative">
        <div className="flex flex-col items-center px-4 sm:px-6 pt-6 sm:pt-8">
          <p className="text-sm text-muted-foreground mb-3 font-medium tracking-wide uppercase">
            Choose Your Language / Elige tu idioma / Scegli la lingua
          </p>
          <div className="flex gap-3" data-testid="language-selector">
            {SUPPORTED_LANGS.map((lang) => (
              <Button
                key={lang}
                variant={i18n.language === lang ? "default" : "outline"}
                size="lg"
                className={`px-5 py-2.5 text-base font-semibold rounded-xl transition-all ${
                  i18n.language === lang
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30 scale-105"
                    : "bg-card/60 backdrop-blur-sm border-primary/30 hover:bg-primary/20 hover:border-primary/50"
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

        <div className="relative max-w-2xl mx-auto px-4 sm:px-6 pt-6 pb-10 sm:pt-12 sm:pb-16 text-center">
          <img
            src={logoImage}
            alt="The Upper Room"
            className="w-20 h-20 sm:w-24 sm:h-24 mx-auto rounded-2xl shadow-xl mb-4 object-cover"
            data-testid="img-landing-logo"
          />
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-primary mb-6 leading-tight" data-testid="text-landing-title">
            The Upper Room
          </h1>
          <p className="text-lg sm:text-xl md:text-2xl text-muted-foreground max-w-xl mx-auto leading-relaxed" data-testid="text-landing-subtitle">
            {t('landing.heroSubtitle')}
          </p>
        </div>
      </section>

      <div className="max-w-[700px] mx-auto px-6 sm:px-8">

        <section className="py-20 sm:py-24 text-center" data-testid="section-1">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-6">
            {t('landing.s1Headline')}
          </h2>
          <p className="text-primary font-semibold text-lg sm:text-xl mb-6">
            {t('landing.s1Body2')}
          </p>
          <p className="text-muted-foreground leading-relaxed">
            {t('landing.s1Body4')}
          </p>
        </section>

        <div className="w-12 h-px bg-primary/20 mx-auto" />

        <section className="py-20 sm:py-24" data-testid="section-2">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-14 text-center">
            {t('landing.s2Headline')}
          </h2>
          <div className="space-y-12">
            {[
              { title: t('landing.s2PresenceTitle'), text: t('landing.s2PresenceText') },
              { title: t('landing.s2TimeTitle'), text: t('landing.s2TimeText') },
              { title: t('landing.s2ConsistencyTitle'), text: t('landing.s2ConsistencyText') },
            ].map((block) => (
              <div key={block.title} className="text-center">
                <h3 className="text-xl font-display font-bold text-primary mb-2">
                  {block.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg mx-auto">
                  {block.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="w-12 h-px bg-primary/20 mx-auto" />

        <section className="py-20 sm:py-24" data-testid="section-3">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3 text-center">
            {t('landing.s3Headline')}
          </h2>
          <p className="text-muted-foreground text-center mb-14 max-w-lg mx-auto">
            {t('landing.s3Subheadline')}
          </p>
          <div className="space-y-12">
            {[
              { title: t('landing.s3ProfileTitle'), text: t('landing.s3ProfileText') },
              { title: t('landing.s3RhythmTitle'), text: t('landing.s3RhythmText') },
              { title: t('landing.s3WalksTitle'), text: t('landing.s3WalksText') },
            ].map((block) => (
              <div key={block.title} className="text-center">
                <h3 className="text-xl font-display font-bold text-foreground mb-2">
                  {block.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-lg mx-auto">
                  {block.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm text-primary/70 italic text-center mt-14 max-w-md mx-auto leading-relaxed">
            {t('landing.s3FootNote')}
          </p>
        </section>

        <div className="w-12 h-px bg-primary/20 mx-auto" />

        <section className="py-20 sm:py-24 text-center" data-testid="section-4">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-10">
            {t('landing.s4Headline')}
          </h2>
          <div className="max-w-md mx-auto space-y-6 text-left">
            {[
              { step: "1", text: t('landing.s4Step1') },
              { step: "2", text: t('landing.s4Step2') },
              { step: "3", text: t('landing.s4Step3') },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
                  {item.step}
                </div>
                <p className="text-muted-foreground leading-relaxed pt-1">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm text-primary/60 italic mt-8">
            {t('landing.s4FootNote')}
          </p>
        </section>

        <div className="w-12 h-px bg-primary/20 mx-auto" />

        <section className="py-20 sm:py-24 text-center" data-testid="section-5">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3">
            {t('landing.s5Headline')}
          </h2>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto">
            {t('landing.s5Body')}
          </p>
          <div className="max-w-[280px] mx-auto space-y-3">
            <a href="/api/login" className="block">
              <Button
                className="w-full gap-2 py-5 text-base font-semibold rounded-xl shadow-lg"
                size="lg"
                data-testid="button-create-account"
              >
                <Mail className="w-5 h-5" />
                {t('landing.s5PrimaryBtn')}
              </Button>
            </a>
            <a href="/events" className="block">
              <Button
                variant="outline"
                className="w-full gap-2 py-5 text-base font-semibold rounded-xl border-primary/30"
                size="lg"
                data-testid="button-find-walk"
              >
                <MapPin className="w-5 h-5" />
                {t('landing.s5SecondaryBtn')}
              </Button>
            </a>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            {t('landing.s5SmallText')}
          </p>
        </section>

        <div className="flex items-center justify-center gap-6 pb-6">
          {socialLinks.map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-primary transition-colors"
              data-testid={`link-social-${link.label.toLowerCase()}`}
            >
              <link.icon className="w-5 h-5" />
            </a>
          ))}
        </div>

        <div className="pb-6 text-center">
          <p className="text-xs text-primary/60 font-medium tracking-wider" data-testid="text-hashtags-landing">
            #FatherFirst #TheUpperRoom #UpperRoomCommunity
          </p>
        </div>

        <div className="pb-6 text-center space-y-1">
          <p className="text-xs text-primary/50 italic" data-testid="text-james-verse">
            "{t('landing.heroQuote1')}" — {t('landing.heroQuote1Ref')}
          </p>
          <p className="text-xs text-primary/50 italic" data-testid="text-romans12-verse">
            "{t('landing.heroQuote2')}" — {t('landing.heroQuote2Ref')}
          </p>
        </div>

        <footer className="border-t border-border/20 py-6 text-center">
          <p className="text-xs text-muted-foreground/60">
            The Upper Room
          </p>
        </footer>
      </div>
    </div>
  );
}
