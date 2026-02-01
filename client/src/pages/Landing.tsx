import { BookOpen, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Logo_1769959497146.jpg";

export default function Landing() {
  return (
    <div className="min-h-screen starry-bg text-foreground font-sans flex flex-col">
      {/* Hero Section */}
      <section className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <div className="text-center relative z-10">
          {/* Logo - cropped to show only the door */}
          <div className="mb-8 animate-fade-in-up">
            <div className="w-40 h-40 md:w-56 md:h-56 mx-auto rounded-2xl shadow-2xl overflow-hidden animate-float">
              <img 
                src={logoImage} 
                alt="The Upper Room" 
                className="w-full h-full object-cover object-top scale-125"
                style={{ objectPosition: 'center 25%' }}
                data-testid="img-hero-logo"
              />
            </div>
          </div>
          
          <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold text-foreground mb-4 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            The Upper Room
          </h1>

          <p className="text-lg text-primary font-medium mb-2 animate-fade-in-up" style={{ animationDelay: '0.15s' }}>
            Jack of All, Master of One
          </p>
          
          <p className="text-muted-foreground max-w-md mx-auto mb-12 leading-relaxed font-serif animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Daily scriptures and meditations for your spiritual journey.
          </p>
          
          {/* Two Main Options */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <a href="/api/login" data-testid="button-daily-scripture">
              <Button size="lg" className="bg-primary text-lg h-14 px-8 rounded-xl hover:scale-105 transition-transform glow-gold text-primary-foreground font-semibold w-64 gap-3">
                <BookOpen className="w-5 h-5" />
                Daily Scripture
              </Button>
            </a>
            <a href="/api/login" data-testid="button-meditations">
              <Button size="lg" variant="outline" className="text-lg h-14 px-8 rounded-xl hover:scale-105 transition-transform border-primary/40 text-primary hover:bg-primary/10 font-semibold w-64 gap-3">
                <Sparkles className="w-5 h-5" />
                Meditations
              </Button>
            </a>
          </div>
        </div>
        
        {/* Subtle glow behind hero */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-primary/5 rounded-full blur-3xl -z-10" />
      </section>

      {/* Footer */}
      <footer className="py-6 text-center border-t border-border/20">
        <p className="text-sm text-muted-foreground">The Upper Room</p>
      </footer>
    </div>
  );
}
