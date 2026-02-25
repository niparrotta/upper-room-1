import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-beach-walk.png";
import scriptureImage from "../assets/images/scripture-peace.png";
import eveningImage from "../assets/images/evening-path.png";
import phoneMockup from "../assets/images/phone-mockup.png";
import communityPath from "../assets/images/community-path.png";
import {
  BookOpen, Headphones, Users, Globe, MapPin,
  ArrowRight, Footprints, Mail, Play, Share2, Timer, Smartphone
} from "lucide-react";
import { SiWhatsapp, SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

const WHATSAPP_NUMBER = "18458006491";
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

  const handleWhatsAppJoin = () => {
    const encoded = encodeURIComponent(t('landing.whatsappMessage'));
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `whatsapp://send?phone=${WHATSAPP_NUMBER}&text=${encoded}`;
      setTimeout(() => {
        window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`, "_blank");
      }, 800);
    } else {
      window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`, "_blank");
    }
  };

  const socialLinks = [
    { icon: SiFacebook, label: "Facebook", href: "#" },
    { icon: SiInstagram, label: "Instagram", href: "#" },
    { icon: SiYoutube, label: "YouTube", href: "#" },
    { icon: SiTiktok, label: "TikTok", href: "#" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">

      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/85 via-background/70 to-background" />
        </div>

        <div className="relative flex flex-col items-center px-4 sm:px-6 pt-6 sm:pt-8">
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
            className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-2xl shadow-xl mb-5 object-cover"
            data-testid="img-landing-logo"
          />
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-primary mb-4 leading-tight" data-testid="text-landing-title">
            The Upper Room
          </h1>
          <p className="text-lg sm:text-xl text-foreground font-semibold max-w-lg mx-auto mb-3" data-testid="text-landing-subtitle">
            {t('landing.heroSubtitle')}
          </p>
          <p className="text-sm sm:text-base text-muted-foreground max-w-lg mx-auto mb-4">
            {t('landing.heroDescription')}
          </p>
          <div className="max-w-lg mx-auto mb-8 space-y-1.5 text-center">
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

          <div className="max-w-xs mx-auto space-y-3">
            <Button
              onClick={handleWhatsAppJoin}
              className="w-full gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white py-5 text-base font-semibold rounded-xl shadow-lg"
              size="lg"
              data-testid="button-whatsapp-join"
            >
              <SiWhatsapp className="w-5 h-5" />
              {t('landing.joinWhatsApp')}
            </Button>

            <a href="/api/login" className="block">
              <Button
                className="w-full gap-2 py-5 text-base font-semibold rounded-xl shadow-lg"
                size="lg"
                data-testid="button-email-signin"
              >
                <Mail className="w-5 h-5" />
                {t('landing.signInWithEmail')}
              </Button>
            </a>

            <a href="/" className="block">
              <Button
                variant="outline"
                className="w-full gap-2 py-5 text-base font-semibold rounded-xl border-primary/30 hover:bg-primary/10"
                size="lg"
                data-testid="button-start-listening"
              >
                <Play className="w-5 h-5" />
                {t('landing.startListening')}
              </Button>
            </a>

            <a href="/events" className="block">
              <Button
                variant="outline"
                className="w-full gap-2 py-5 text-base font-semibold rounded-xl border-border hover:bg-muted"
                size="lg"
                data-testid="button-events-hero"
              >
                <MapPin className="w-5 h-5" />
                Our Events
              </Button>
            </a>
          </div>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">

        <section className="py-10 sm:py-14">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="w-full md:w-1/2">
              <img
                src={scriptureImage}
                alt="Peaceful scripture reading"
                className="w-full rounded-2xl shadow-lg object-cover aspect-video"
                data-testid="img-scripture"
              />
            </div>
            <div className="w-full md:w-1/2 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                {t('landing.manifestationTitle')}
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {t('landing.manifestationDesc')}
              </p>
              <div className="space-y-3 pt-2">
                {[
                  { icon: BookOpen, label: t('landing.readingPlanLabel') + " — " + t('landing.readingPlanValue') },
                  { icon: Headphones, label: t('landing.featureAudioBible') },
                  { icon: Users, label: t('landing.featureCommunity') },
                  { icon: Globe, label: t('landing.featureLanguages') },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <item.icon className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-sm text-muted-foreground">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-14">
          <div className="flex flex-col md:flex-row items-center gap-8">
            <div className="w-full md:w-1/2">
              <img
                src={phoneMockup}
                alt="Share your listening journey"
                className="w-full max-w-[280px] mx-auto rounded-2xl shadow-2xl object-cover"
                data-testid="img-phone-mockup"
              />
            </div>
            <div className="w-full md:w-1/2 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground">
                {t('landing.yourHomeBase')}
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {t('landing.yourHomeBaseDesc')}
              </p>
              <div className="space-y-4 pt-2">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <BookOpen className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('landing.followPlan')}</p>
                    <p className="text-xs text-muted-foreground">{t('landing.followPlanDesc')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Timer className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('landing.trackTime')}</p>
                    <p className="text-xs text-muted-foreground">{t('landing.trackTimeDesc')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Share2 className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('landing.shareJourney')}</p>
                    <p className="text-xs text-muted-foreground">{t('landing.shareJourneyDesc')}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Globe className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{t('landing.availableLanguages')}</p>
                    <p className="text-xs text-muted-foreground">{t('landing.availableLanguagesDesc')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-14">
          <div className="flex flex-col md:flex-row-reverse items-center gap-8">
            <div className="w-full md:w-1/2">
              <img
                src={communityPath}
                alt="Community walking together"
                className="w-full rounded-2xl shadow-lg object-cover aspect-video"
                data-testid="img-community"
              />
            </div>
            <div className="w-full md:w-1/2">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-6">
                {t('landing.itsSimple')}
              </h2>
              <div className="space-y-5">
                {[
                  { step: "1", text: t('landing.step1') },
                  { step: "2", text: t('landing.step2') },
                  { step: "3", text: t('landing.step3') },
                ].map((item) => (
                  <div key={item.step} className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
                      {item.step}
                    </div>
                    <p className="text-base text-muted-foreground">{item.text}</p>
                  </div>
                ))}
              </div>
              <a href="/" className="inline-block mt-6">
                <Button size="lg" className="gap-2" data-testid="button-start-listening-bottom">
                  {t('landing.startListening')} <ArrowRight className="w-5 h-5" />
                </Button>
              </a>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-14">
          <div className="relative rounded-2xl overflow-hidden">
            <img src={eveningImage} alt="" className="w-full h-64 sm:h-80 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 text-center">
              <Footprints className="w-8 h-8 text-primary mx-auto mb-2" />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-2">
                {t('landing.walkWithUs')}
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                {t('landing.walkWithUsDesc')}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <a href="/">
                  <Button size="lg" className="gap-2 px-8" data-testid="button-enter-app-bottom">
                    {t('landing.joinTheWalk')} <ArrowRight className="w-5 h-5" />
                  </Button>
                </a>
                <a href="/events">
                  <Button size="lg" variant="outline" className="gap-2 px-8" data-testid="button-our-events">
                    <MapPin className="w-5 h-5" /> Our Events
                  </Button>
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-10 sm:pb-14 text-center">
          <div className="flex items-center justify-center gap-6">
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
        </section>

        <section className="pb-6 text-center">
          <p className="text-sm text-primary/80 font-semibold tracking-wide" data-testid="text-hashtags-landing">
            #FatherFirst #TheUpperRoom #UpperRoomCommunity
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {t('share.hashtagReminder', 'Share your journey with these hashtags')}
          </p>
        </section>

        <footer className="border-t border-border/40 py-6 text-center">
          <p className="text-xs text-muted-foreground">
            The Upper Room — Completely free. No ads. No subscriptions. Just fellowship.
          </p>
        </footer>
      </div>
    </div>
  );
}
