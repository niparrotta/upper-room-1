import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BookOpen, Users, Globe, Heart, Library, Play } from "lucide-react";
import { Link } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export default function WebsiteHome() {
  const { t } = useTranslation();

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="text-center pt-4">
        <img 
          src={logoImage} 
          alt={t('common.appName')} 
          className="w-28 h-28 mx-auto rounded-2xl shadow-lg mb-6 object-cover"
          data-testid="img-website-logo"
        />
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-2" data-testid="text-website-title">
          {t('common.appName', 'The Upper Room')}
        </h1>
        <p className="text-lg text-primary font-medium mb-1">
          {t('landing.appMotto', 'Jack of All, Master of One')}
        </p>
        <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
          {t('landing.appTagline', 'Discovering the Word of God in the 21st century')}
        </p>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Heart className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-display font-bold text-foreground mb-2" data-testid="text-mission-title">
                {t('website.missionTitle', 'Our Mission')}
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                {t('website.missionDesc', 'The Upper Room is a spiritual devotional platform dedicated to helping believers engage with Scripture daily. We provide audio Bible readings, a structured community reading plan, and tools to deepen your relationship with God through His Word.')}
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
              {t('website.readingPlanTitle', '240-Day Reading Plan')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('website.readingPlanDesc', 'Join our community in reading through the Bible together. Five chapters each day with audio narration to follow along.')}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Library className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-audio-bible">
              {t('website.audioBibleTitle', 'Audio Bible')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('website.audioBibleDesc', 'Listen to any book and chapter of the Bible with professional audio narration. Available in English, Spanish, and Italian.')}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Globe className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-multilingual">
              {t('website.multilingualTitle', 'Multi-Language Support')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('website.multilingualDesc', 'Access scripture and the full app experience in English, Spanish, and Italian. The entire interface is translated for a seamless experience.')}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-display font-bold text-foreground mb-2" data-testid="text-feature-community">
              {t('website.communityTitle', 'Community Journey')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('website.communityDesc', 'You are not alone in this journey. Our community reads together, encouraging one another as we discover the depth of God\'s Word.')}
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

      <div className="text-center py-6 border-t border-border/40">
        <p className="text-sm text-muted-foreground">
          {t('website.footer', 'The Upper Room - A free devotional platform for spiritual growth.')}
        </p>
      </div>
    </div>
  );
}
