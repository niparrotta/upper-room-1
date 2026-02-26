import { BookOpen, CalendarDays, Library, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export default function Landing() {
  const { t } = useTranslation();
  
  return (
    <div className="min-h-screen starry-bg text-foreground font-sans flex flex-col">
      <section className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center relative z-10">
          <div className="mb-8 animate-fade-in-up">
            <img 
              src={logoImage} 
              alt="The Upper Room" 
              className="w-40 h-40 md:w-56 md:h-56 mx-auto rounded-2xl shadow-2xl object-cover animate-float"
              data-testid="img-hero-logo"
            />
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-foreground mb-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            {t('landing.appName', 'The Upper Room')}
          </h1>

          <p className="text-lg text-primary font-medium mb-2 animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
            {t('landing.appMotto', 'The Upper Room')}
          </p>
          
          <p className="text-muted-foreground max-w-md mx-auto mb-12 leading-relaxed font-serif animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            {t('landing.appTagline', 'Building strong relationships with God, ourselves, and others through daily time in the Word')}
          </p>
          
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-center justify-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <a href="/api/login" data-testid="button-todays-reading">
              <Button size="lg" className="glow-gold font-semibold w-64 gap-3">
                <BookOpen className="w-5 h-5" />
                {t('nav.todaysReading', "Today's Reading")}
              </Button>
            </a>
            <a href="/api/login" data-testid="button-events">
              <Button size="lg" variant="outline" className="border-primary/40 font-semibold w-64 gap-3">
                <CalendarDays className="w-5 h-5" />
                {t('nav.events', 'Events')}
              </Button>
            </a>
            <a href="/api/login" data-testid="button-audio-bible">
              <Button size="lg" variant="outline" className="border-primary/40 font-semibold w-64 gap-3">
                <Library className="w-5 h-5" />
                {t('nav.audioBible', 'Audio Bible')}
              </Button>
            </a>
            <a href="/api/login" data-testid="button-about-us">
              <Button size="lg" variant="outline" className="border-primary/40 font-semibold w-64 gap-3">
                <Info className="w-5 h-5" />
                {t('nav.aboutUs', 'About Us')}
              </Button>
            </a>
          </div>
        </div>
        
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl -z-10" />
      </section>

      <footer className="py-6 text-center border-t border-border/20">
        <p className="text-sm text-muted-foreground">{t('landing.appName', 'The Upper Room')}</p>
      </footer>
    </div>
  );
}
