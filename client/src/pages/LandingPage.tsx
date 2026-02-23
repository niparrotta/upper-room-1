import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import heroImage from "../assets/images/hero-walking.png";
import scriptureImage from "../assets/images/scripture-peace.png";
import communityImage from "../assets/images/community-walk.png";
import eveningImage from "../assets/images/evening-path.png";
import {
  BookOpen, Headphones, Users, Globe, MapPin,
  ArrowRight, Footprints, Mail, LogIn, MessageCircle
} from "lucide-react";
import { SiWhatsapp, SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

const WHATSAPP_NUMBER = "18458006491";
const WHATSAPP_MESSAGE = "Hi! I'd like to join The Upper Room community and receive daily scripture reminders.";

export default function LandingPage() {
  const { t } = useTranslation();

  const handleWhatsAppJoin = () => {
    const encoded = encodeURIComponent(WHATSAPP_MESSAGE);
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

      {/* Hero with background image + sign-up form */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="" className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-b from-background/80 via-background/70 to-background" />
        </div>

        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 pt-12 pb-10 sm:pt-20 sm:pb-16">
          <div className="flex flex-col lg:flex-row lg:items-center lg:gap-12">
            <div className="text-center lg:text-left lg:flex-1 mb-8 lg:mb-0">
              <img
                src={logoImage}
                alt="The Upper Room"
                className="w-16 h-16 sm:w-20 sm:h-20 mx-auto lg:mx-0 rounded-2xl shadow-xl mb-5 object-cover"
                data-testid="img-landing-logo"
              />
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-display font-bold text-primary mb-3 leading-tight" data-testid="text-landing-title">
                The Upper Room
              </h1>
              <p className="text-lg sm:text-xl text-foreground font-semibold max-w-md mx-auto lg:mx-0 mb-2" data-testid="text-landing-subtitle">
                What you put your mind to every day, you will begin to manifest.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground max-w-md mx-auto lg:mx-0 mb-3">
                Dedicate time to OUR FATHER daily — listen to 5 chapters of the Bible, walk with a global community. Completely free.
              </p>
              <p className="text-sm text-primary italic max-w-md mx-auto lg:mx-0" data-testid="text-landing-faith-hearing">
                "{t('info.scriptureQuote3')}" — {t('info.scriptureQuote3Ref')}
              </p>
            </div>

            {/* Join section */}
            <div className="w-full max-w-sm mx-auto lg:mx-0 lg:flex-shrink-0">
              <div className="bg-card/95 backdrop-blur-sm border border-border rounded-2xl p-5 sm:p-6 shadow-2xl">
                <h2 className="text-lg font-display font-bold text-foreground mb-1 text-center" data-testid="text-signup-heading">
                  Join The Community
                </h2>
                <p className="text-xs text-muted-foreground text-center mb-5">
                  Send us a message on WhatsApp to get daily scripture reminders and join the family.
                </p>

                <div className="space-y-3">
                  <Button
                    onClick={handleWhatsAppJoin}
                    className="w-full gap-2 bg-[#25D366] text-white"
                    size="lg"
                    data-testid="button-whatsapp-join"
                  >
                    <SiWhatsapp className="w-5 h-5" /> Join via WhatsApp
                  </Button>

                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-border" />
                    </div>
                    <div className="relative flex justify-center text-xs">
                      <span className="bg-card px-2 text-muted-foreground">or</span>
                    </div>
                  </div>

                  <div className="bg-primary/5 border border-primary/15 rounded-xl p-4 space-y-2.5">
                    <div className="flex items-center gap-2 justify-center">
                      <Mail className="w-4 h-4 text-primary" />
                      <p className="text-sm font-medium text-foreground">Sign in with email</p>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">
                      Track your listening time, see your progress, and receive daily scripture by email.
                    </p>
                    <a
                      href="/api/login"
                      className="inline-flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium transition-colors"
                      data-testid="button-email-signin"
                    >
                      <LogIn className="w-4 h-4" />
                      Sign In
                    </a>
                  </div>

                  <div className="pt-1 space-y-2 text-center">
                    <a href="/events" className="block">
                      <Button variant="outline" className="w-full gap-2" data-testid="button-events-hero">
                        <MapPin className="w-4 h-4" /> Our Events
                      </Button>
                    </a>
                    <a href="/" className="text-xs text-primary hover:underline" data-testid="button-enter-app">
                      or start listening now →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">

        {/* The Philosophy — Manifestation & Law of Attraction */}
        <section className="py-10 sm:py-14">
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 sm:p-8 mb-10 text-center">
            <p className="text-lg sm:text-xl font-display font-bold text-primary italic mb-2" data-testid="text-james-verse">
              "Draw near to God and He will draw near to you."
            </p>
            <p className="text-sm text-muted-foreground">— James 4:8</p>
          </div>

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
                Manifestation Starts with Intention
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                The law of attraction is simple: what you put your mind to every day, you will begin to manifest. We use these walks and daily listening not to understand every verse, but to dedicate this time to OUR FATHER — to draw near to HIM with intention.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                You don't need a group. Start on your own — press play and spend time with FATHER today. And if one day you join a walk, beautiful.
              </p>
              <div className="space-y-3 pt-2">
                {[
                  { icon: BookOpen, label: "240-day reading plan — 5 chapters a day" },
                  { icon: Headphones, label: "Audio Bible with background & lock screen playback" },
                  { icon: Users, label: "Global community walking together" },
                  { icon: Globe, label: "Available in English, Spanish & Italian" },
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

        {/* How it works with community image */}
        <section className="pb-10 sm:pb-14">
          <div className="flex flex-col md:flex-row-reverse items-center gap-8">
            <div className="w-full md:w-1/2">
              <img
                src={communityImage}
                alt="Community walking together"
                className="w-full rounded-2xl shadow-lg object-cover aspect-video"
                data-testid="img-community"
              />
            </div>
            <div className="w-full md:w-1/2">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-6">
                It's Simple
              </h2>
              <div className="space-y-5">
                {[
                  { step: "1", text: "Open the website and press play — dedicate this time to FATHER" },
                  { step: "2", text: "Listen while you walk, rest, or go about your day" },
                  { step: "3", text: "Come back tomorrow — consistency is the key to manifestation" },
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
                <Button size="lg" className="gap-2" data-testid="button-start-listening">
                  Start Listening <ArrowRight className="w-5 h-5" />
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* 5:33 PM Walk CTA with evening image */}
        <section className="pb-10 sm:pb-14">
          <div className="relative rounded-2xl overflow-hidden">
            <img src={eveningImage} alt="" className="w-full h-64 sm:h-80 object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-10 text-center">
              <Footprints className="w-8 h-8 text-primary mx-auto mb-2" />
              <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-2">
                Walk With Us at 5:33 PM
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
                Every evening, communities around the world step outside to spend time with FATHER. Do it on your own, or join a walk — either way, you're drawing near to HIM.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                <a href="/">
                  <Button size="lg" className="gap-2 px-8" data-testid="button-enter-app-bottom">
                    Enter The Website <ArrowRight className="w-5 h-5" />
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

        {/* Social + WhatsApp */}
        <section className="pb-10 sm:pb-14 text-center">
          <Button
            size="lg"
            className="gap-2 bg-[#25D366] text-white mb-6"
            onClick={handleWhatsAppJoin}
            data-testid="link-whatsapp"
          >
            <MessageCircle className="w-5 h-5" />
            Message Us on WhatsApp
          </Button>
          <div className="flex items-center justify-center gap-6">
            {socialLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground transition-colors"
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
