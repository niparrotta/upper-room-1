import { Link } from "wouter";
import { Sparkles, BookOpen, Music, Users, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      {/* Navbar */}
      <header className="fixed top-0 w-full z-50 bg-background/80 backdrop-blur-md border-b border-border/40">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <span className="text-xl font-bold font-display text-primary">Sanctuary</span>
          </div>
          <a href="/api/login">
            <Button className="bg-primary hover:bg-primary/90 text-white rounded-full px-6 shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5">
              Begin Journey
            </Button>
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 md:pt-48 md:pb-32 overflow-hidden">
        <div className="container mx-auto px-6 text-center relative z-10">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8 animate-fade-in-up">
            <Sparkles className="w-4 h-4" />
            <span>A Daily Guide for Your Soul</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold text-foreground mb-6 leading-tight max-w-4xl mx-auto">
            Find Peace in the <br/>
            <span className="text-gradient-gold">Living Word</span>
          </h1>
          
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed font-serif">
            Daily audio scriptures, AI-guided meditations, and a community of believers walking together in faith.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <a href="/api/login">
              <Button size="lg" className="bg-primary text-lg h-14 px-8 rounded-full hover:scale-105 transition-transform shadow-xl shadow-primary/25">
                Start Free Today
              </Button>
            </a>
            <Button variant="outline" size="lg" className="h-14 px-8 rounded-full border-2 border-primary/20 text-primary hover:bg-primary/5 hover:border-primary/40">
              Listen to Sample
            </Button>
          </div>
        </div>
        
        {/* Abstract Background Elements */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10 animate-pulse" />
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-white/50">
        <div className="container mx-auto px-6">
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard 
              icon={BookOpen}
              title="Daily Readings"
              description="Journey through 5 chapters a day with immersive audio recordings curated for reflection."
            />
            <FeatureCard 
              icon={Music}
              title="AI Meditations"
              description="Upload your voice to generate personalized, biblically-grounded meditations that speak to you."
            />
            <FeatureCard 
              icon={Users}
              title="Faith Community"
              description="Connect with others, share prayer requests, and hold each other accountable."
            />
          </div>
        </div>
      </section>

      {/* Visual Break / Image */}
      <section className="py-24 container mx-auto px-6">
        <div className="rounded-3xl overflow-hidden shadow-2xl relative h-[400px] md:h-[600px] group">
          {/* Unsplash image of a person reading peacefully in nature */}
          <img 
            src="https://pixabay.com/get/g02b500e6553256b6ba3cd6a32f5cda95ad0b22604b3f4d768f2837c858143f928be4236a10c778010ddc441ee5fbf3aff4c74775388a1d5b8da122e9b95800e8_1280.jpg" 
            alt="Peaceful reading" 
            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-10">
            <div className="text-white max-w-xl">
              <h3 className="text-3xl font-display font-bold mb-4">Sacred Echoes</h3>
              <p className="text-lg opacity-90 font-serif italic">"Thy word is a lamp unto my feet, and a light unto my path."</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-foreground text-background py-12">
        <div className="container mx-auto px-6 text-center">
          <h2 className="text-2xl font-display font-bold mb-6 text-primary">Sanctuary</h2>
          <p className="text-white/60 mb-8 max-w-md mx-auto">Building the spiritual infrastructure for a modern faith journey.</p>
          <div className="flex justify-center gap-6 text-sm text-white/40">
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
    <div className="bg-white p-8 rounded-2xl shadow-sm border border-border/50 hover:shadow-xl hover:border-primary/20 transition-all duration-300 group">
      <div className="w-14 h-14 rounded-full bg-primary/5 text-primary flex items-center justify-center mb-6 group-hover:bg-primary group-hover:text-white transition-colors">
        <Icon className="w-7 h-7" />
      </div>
      <h3 className="text-xl font-bold font-serif mb-3 text-foreground">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}
