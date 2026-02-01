import { BookOpen, Music, Users, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoImage from "@assets/Logo_1769959497146.jpg";

export default function Landing() {
  return (
    <div className="min-h-screen starry-bg text-foreground font-sans">
      {/* Navbar */}
      <header className="fixed top-0 w-full z-50 bg-background/60 backdrop-blur-md border-b border-border/30">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={logoImage} alt="The Upper Room" className="w-10 h-10 rounded-md object-cover" />
            <span className="text-xl font-bold font-display text-primary">The Upper Room</span>
          </div>
          <a href="/api/login" data-testid="link-login-header">
            <Button className="bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-6 glow-gold transition-all hover:-translate-y-0.5">
              Enter
            </Button>
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden">
        <div className="container mx-auto px-6 text-center relative z-10">
          {/* Logo */}
          <div className="mb-8 animate-fade-in-up">
            <img 
              src={logoImage} 
              alt="The Upper Room" 
              className="w-40 h-40 md:w-56 md:h-56 mx-auto rounded-2xl shadow-2xl object-cover animate-float"
              data-testid="img-hero-logo"
            />
          </div>
          
          {/* Tagline Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            <Sparkles className="w-4 h-4" />
            <span>Jack of All, Master of One</span>
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-display font-bold text-foreground mb-6 leading-tight max-w-4xl mx-auto animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            The Upper Room
          </h1>
          
          <p className="text-xl md:text-2xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed font-serif animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            Daily audio scriptures, AI-guided meditations, and a community walking together in faith.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
            <a href="/api/login" data-testid="button-get-started">
              <Button size="lg" className="bg-primary text-lg h-14 px-10 rounded-full hover:scale-105 transition-transform glow-gold text-primary-foreground font-semibold">
                Begin Your Journey
              </Button>
            </a>
          </div>
        </div>
        
        {/* Subtle glow behind hero */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-3xl -z-10" />
      </section>

      {/* Features Grid */}
      <section className="py-24">
        <div className="container mx-auto px-6">
          <h2 className="text-3xl md:text-4xl font-display font-bold text-center mb-16 text-foreground">
            Your Spiritual Companion
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard 
              icon={BookOpen}
              title="Daily Readings"
              description="Journey through 5 chapters a day with immersive audio recordings curated for reflection."
            />
            <FeatureCard 
              icon={Music}
              title="AI Meditations"
              description="Generate personalized, biblically-grounded meditations that speak directly to your heart."
            />
            <FeatureCard 
              icon={Users}
              title="Faith Community"
              description="Connect with others, share prayer requests, and hold each other accountable."
            />
          </div>
        </div>
      </section>

      {/* Quote Section */}
      <section className="py-20 container mx-auto px-6">
        <div className="max-w-3xl mx-auto text-center">
          <blockquote className="text-2xl md:text-3xl font-serif italic text-foreground/80 mb-6">
            "Thy word is a lamp unto my feet, and a light unto my path."
          </blockquote>
          <cite className="text-primary font-medium">— Psalm 119:105</cite>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-background/50 border-t border-border/30 py-12">
        <div className="container mx-auto px-6 text-center">
          <div className="flex items-center justify-center gap-3 mb-6">
            <img src={logoImage} alt="The Upper Room" className="w-8 h-8 rounded-md object-cover" />
            <span className="text-xl font-display font-bold text-primary">The Upper Room</span>
          </div>
          <p className="text-muted-foreground mb-8 max-w-md mx-auto text-sm">
            Building the spiritual infrastructure for a modern faith journey.
          </p>
          <div className="flex justify-center gap-6 text-sm text-muted-foreground">
            <a href="#" className="hover:text-primary transition-colors">Privacy</a>
            <a href="#" className="hover:text-primary transition-colors">Terms</a>
            <a href="#" className="hover:text-primary transition-colors">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, description }: { icon: any, title: string, description: string }) {
  return (
    <div className="bg-card/50 backdrop-blur-sm p-8 rounded-2xl border border-border/50 hover:border-primary/30 transition-all duration-300 group" data-testid={`card-feature-${title.toLowerCase().replace(/\s/g, '-')}`}>
      <div className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-xl font-bold font-serif mb-3 text-foreground">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
