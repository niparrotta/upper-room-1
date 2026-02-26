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

      <div className="max-w-[1050px] mx-auto px-6 sm:px-8">

        <section className="py-16 sm:py-20 text-center" data-testid="section-1">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-foreground mb-8 leading-tight">
            {t('landing.s1Headline')}
          </h2>
          <div className="max-w-2xl mx-auto space-y-5">
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {t('landing.s1Body1')}
            </p>
            <p className="text-lg sm:text-xl text-primary font-semibold">
              {t('landing.s1Body2')}
            </p>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {t('landing.s1Body3')}
            </p>
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed">
              {t('landing.s1Body4')}
            </p>
          </div>
        </section>

        <div className="w-16 h-px bg-primary/20 mx-auto" />

        <section className="py-16 sm:py-20" data-testid="section-2">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-foreground mb-12 text-center leading-tight">
            {t('landing.s2Headline')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            {[
              { title: t('landing.s2PresenceTitle'), text: t('landing.s2PresenceText') },
              { title: t('landing.s2TimeTitle'), text: t('landing.s2TimeText') },
              { title: t('landing.s2ConsistencyTitle'), text: t('landing.s2ConsistencyText') },
            ].map((block) => (
              <div key={block.title} className="text-center md:text-left">
                <h3 className="text-xl sm:text-2xl font-display font-bold text-primary mb-3">
                  {block.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {block.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="w-16 h-px bg-primary/20 mx-auto" />

        <section className="py-16 sm:py-20" data-testid="section-3">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-foreground mb-4 leading-tight">
              {t('landing.s3Headline')}
            </h2>
            <p className="text-base sm:text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
              {t('landing.s3Subheadline')}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10 mb-10">
            {[
              { title: t('landing.s3ProfileTitle'), text: t('landing.s3ProfileText') },
              { title: t('landing.s3RhythmTitle'), text: t('landing.s3RhythmText') },
              { title: t('landing.s3WalksTitle'), text: t('landing.s3WalksText') },
            ].map((block) => (
              <div key={block.title} className="text-center md:text-left">
                <h3 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-3">
                  {block.title}
                </h3>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
                  {block.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm sm:text-base text-primary/80 italic text-center max-w-xl mx-auto leading-relaxed">
            {t('landing.s3FootNote')}
          </p>
        </section>

        <div className="w-16 h-px bg-primary/20 mx-auto" />

        <section className="py-16 sm:py-20 text-center" data-testid="section-4">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-foreground mb-10 leading-tight">
            {t('landing.s4Headline')}
          </h2>
          <div className="max-w-xl mx-auto space-y-6">
            {[
              { step: "1", text: t('landing.s4Step1') },
              { step: "2", text: t('landing.s4Step2') },
              { step: "3", text: t('landing.s4Step3') },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-4 text-left">
                <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">
                  {item.step}
                </div>
                <p className="text-base sm:text-lg text-muted-foreground leading-relaxed pt-1.5">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm text-primary/70 italic mt-8">
            {t('landing.s4FootNote')}
          </p>
        </section>

        <div className="w-16 h-px bg-primary/20 mx-auto" />

        <section className="py-16 sm:py-20 text-center" data-testid="section-5">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-display font-bold text-foreground mb-4 leading-tight">
            {t('landing.s5Headline')}
          </h2>
          <p className="text-base sm:text-lg text-muted-foreground max-w-xl mx-auto mb-8 leading-relaxed">
            {t('landing.s5Body')}
          </p>
          <div className="max-w-xs mx-auto space-y-3">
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

        <section className="pb-10 text-center">
          <div className="flex items-center justify-center gap-6 mb-6">
            {socialLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-primary transition-colors"
                data-testid={`link-social-${link.label.toLowerCase()}`}
              >
                <link.icon className="w-6 h-6" />
              </a>
            ))}
          </div>
          <p className="text-sm text-primary/80 font-semibold tracking-wide mb-1" data-testid="text-hashtags-landing">
            #FatherFirst #TheUpperRoom #UpperRoomCommunity
          </p>
          <p className="text-xs text-muted-foreground">
            {t('share.hashtagReminder')}
          </p>
        </section>

        <section className="pb-8 text-center">
          <div className="max-w-lg mx-auto space-y-1.5">
            <p className="text-xs sm:text-sm text-primary/80 italic" data-testid="text-landing-faith-hearing">
              "{t('info.scriptureQuote3')}" — {t('info.scriptureQuote3Ref')}
            </p>
            <p className="text-xs sm:text-sm text-primary/80 italic" data-testid="text-james-verse">
              "{t('landing.heroQuote1')}" — {t('landing.heroQuote1Ref')}
            </p>
            <p className="text-xs sm:text-sm text-primary/80 italic" data-testid="text-romans12-verse">
              "{t('landing.heroQuote2')}" — {t('landing.heroQuote2Ref')}
            </p>
          </div>
        </section>

        <footer className="border-t border-border/40 py-6 text-center">
          <p className="text-xs text-muted-foreground">
            The Upper Room
          </p>
        </footer>
      </div>
    </div>
  );
}
