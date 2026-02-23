import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Globe, Users, Headphones, Bell, Footprints, Play, Library } from "lucide-react";
import { Link } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export default function AboutUs() {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center pt-4">
        <img 
          src={logoImage} 
          alt={t('common.appName')} 
          className="w-24 h-24 mx-auto rounded-2xl shadow-lg mb-6 object-cover"
          data-testid="img-about-logo"
        />
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2" data-testid="text-about-title">
          {t('about.title', 'About The Upper Room')}
        </h1>
        <p className="text-lg text-primary font-medium mb-1">
          {t('landing.appMotto', 'Jack of All, Master of One')}
        </p>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          A global community dedicating daily time to OUR FATHER
        </p>
      </div>

      {/* James 4:8 Feature Verse */}
      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 sm:p-8 text-center">
        <p className="text-lg sm:text-xl font-display font-bold text-primary italic mb-2" data-testid="text-about-verse">
          "Draw near to God and He will draw near to you."
        </p>
        <p className="text-sm text-muted-foreground">— James 4:8</p>
      </div>

      {/* Romans 10:17 Verse */}
      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 sm:p-8 text-center">
        <p className="text-lg sm:text-xl font-display font-bold text-primary italic mb-2" data-testid="text-about-faith-hearing">
          "{t('info.scriptureQuote3')}"
        </p>
        <p className="text-sm text-muted-foreground">— {t('info.scriptureQuote3Ref')}</p>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Footprints className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-display font-bold text-foreground mb-2" data-testid="text-about-mission">
                {t('about.missionTitle', 'Our Mission')}
              </h2>
              <p className="text-muted-foreground leading-relaxed mb-3">
                The Upper Room is built on the principle of manifestation and the law of attraction — what you put your mind to every day, you will begin to manifest. We use these walks and daily Scripture listening not to understand every verse, but to dedicate this time to OUR FATHER with intention.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                You don't need to join a group to start. Begin on your own — press play and spend time with FATHER today. And if one day you join a walk, beautiful. This website is our free tool for the journey — providing audio Bible readings, a 240-day community reading plan, and everything you need to draw near to HIM.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <BookOpen className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-reading-plan">
              {t('about.readingPlanTitle', '240-Day Reading Plan')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              A community reading plan with 5 chapters daily. Audio playback automatically advances through each chapter so you can listen hands-free — dedicating your time to FATHER.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Headphones className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-audio-bible">
              {t('about.audioBibleTitle', 'Audio Bible')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Browse and listen to every book and chapter of the Bible. Continuous playback keeps the Scripture flowing as you spend time with FATHER.
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Globe className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-multilingual">
              {t('about.multilingualTitle', 'Multi-Language Support')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('about.multilingualDesc', 'The full app experience is available in English, Spanish, and Italian — including the interface, Bible text, and audio.')}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Bell className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-notifications">
              {t('about.notificationsTitle', 'Daily Reminders')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('about.notificationsDesc', 'Customizable push notifications remind you at 5:33 PM for scripture and 8:33 PM for reflection. Never miss a day.')}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border sm:col-span-2">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-free">
              {t('about.freeTitle', 'Completely Free')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              The Upper Room website is entirely free. No subscriptions, no paywalls, no ads. This is a tool for anyone who wants to spend daily time with FATHER — by the community, for the community.
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
        <Link href="/">
          <Button size="lg" className="w-64 gap-3" data-testid="button-go-to-reading">
            <Play className="w-5 h-5" />
            {t('nav.todaysReading', "Today's Reading")}
          </Button>
        </Link>
        <Link href="/library">
          <Button size="lg" variant="outline" className="w-64 gap-3" data-testid="button-go-to-audio-bible">
            <Library className="w-5 h-5" />
            {t('nav.audioBible', 'Audio Bible')}
          </Button>
        </Link>
      </div>

      <div className="text-center py-4">
        <p className="text-sm text-primary/80 font-semibold tracking-wide" data-testid="text-hashtags-about">
          #FatherFirst #TheUpperRoom #UpperRoomCommunity
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {t('share.hashtagReminderTag', 'Tag us when you share your journey')}
        </p>
      </div>

      <div className="text-center py-4 border-t border-border/40">
        <p className="text-sm text-muted-foreground">
          {t('website.footer', 'The Upper Room - A free devotional platform for spiritual growth.')}
        </p>
      </div>
    </div>
  );
}
