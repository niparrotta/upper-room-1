import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  BookOpen, Headphones, Users, Globe, Trophy, Bell,
  MessageCircle, ArrowRight, CheckCircle, Footprints, Mail, Phone, LogIn, UserPlus
} from "lucide-react";
import { SiFacebook, SiInstagram, SiYoutube, SiTiktok } from "react-icons/si";

export default function LandingPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [wantsEmail, setWantsEmail] = useState(true);
  const [wantsWhatsApp, setWantsWhatsApp] = useState(true);
  const [subscribed, setSubscribed] = useState(false);

  const subscribeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/subscribe", { email, name, phone, wantsEmail, wantsWhatsApp });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Welcome to the family!", description: "You've been signed up successfully." });
      setSubscribed(true);
    },
    onError: (err: any) => {
      const msg = err?.message || "Something went wrong";
      if (msg.includes("already subscribed")) {
        toast({ title: "Already subscribed", description: "This email is already on our list!" });
      } else {
        toast({ title: "Error", description: msg, variant: "destructive" });
      }
    },
  });

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes("@")) return;
    if (!wantsEmail && !wantsWhatsApp) {
      toast({ title: "Please choose a preference", description: "Select at least email or WhatsApp to stay connected.", variant: "destructive" });
      return;
    }
    subscribeMutation.mutate();
  };

  const features = [
    {
      icon: BookOpen,
      title: "240-Day Reading Plan",
      desc: "Walk through the entire Bible with your community. 5 chapters daily, auto-play audio so you can listen hands-free.",
    },
    {
      icon: Headphones,
      title: "Audio Bible",
      desc: "Listen to every book and chapter. Background playback with lock screen controls — perfect for your evening walk.",
    },
    {
      icon: Trophy,
      title: "My Time with Father",
      desc: "Track how many hours you've spent in Scripture. See your progress grow and stay accountable.",
    },
    {
      icon: Users,
      title: "Community",
      desc: "See who's been spending time with Father. Use your real name or stay anonymous -- it's your choice.",
    },
    {
      icon: Globe,
      title: "Multi-Language",
      desc: "Full experience in English, Spanish, and Italian — interface, Bible text, and audio included.",
    },
    {
      icon: Footprints,
      title: "5:33 PM Community Walks",
      desc: "Join communities around the world walking together in the evening, listening to Scripture.",
    },
  ];

  const socialLinks = [
    { icon: SiFacebook, label: "Facebook", href: "#", color: "hover:text-blue-500" },
    { icon: SiInstagram, label: "Instagram", href: "#", color: "hover:text-pink-500" },
    { icon: SiYoutube, label: "YouTube", href: "#", color: "hover:text-red-500" },
    { icon: SiTiktok, label: "TikTok", href: "#", color: "hover:text-foreground" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        {/* Hero */}
        <section className="text-center pt-12 pb-10 sm:pt-20 sm:pb-16">
          <img
            src={logoImage}
            alt="The Upper Room"
            className="w-24 h-24 sm:w-32 sm:h-32 mx-auto rounded-2xl shadow-xl mb-6 object-cover"
            data-testid="img-landing-logo"
          />
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-bold text-primary mb-4 leading-tight" data-testid="text-landing-title">
            The Upper Room
          </h1>
          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-2" data-testid="text-landing-subtitle">
            A global community walking together, listening to Scripture.
          </p>
          <p className="text-base text-muted-foreground max-w-xl mx-auto mb-8">
            Completely free. No ads. No subscriptions. Just fellowship.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <a href="/">
              <Button size="lg" className="gap-2 text-base px-8" data-testid="button-enter-app">
                Enter The App <ArrowRight className="w-5 h-5" />
              </Button>
            </a>
            <a href="#signup">
              <Button size="lg" variant="outline" className="gap-2 text-base px-8" data-testid="button-stay-connected">
                <Mail className="w-5 h-5" /> Stay Connected
              </Button>
            </a>
          </div>
        </section>

        {/* What We Do */}
        <section className="pb-12 sm:pb-16">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-center text-foreground mb-3" data-testid="text-section-what">
            What Is The Upper Room?
          </h2>
          <p className="text-center text-muted-foreground max-w-2xl mx-auto mb-8">
            We're a community that gathers at 5:33 PM to walk and listen to the Bible together.
            This app is our free tool — audio Bible, reading plan, progress tracking, and more.
          </p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <Card key={i} className="bg-card border-border">
                <CardContent className="p-6">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-3">
                    <f.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="font-display font-bold text-foreground mb-1" data-testid={`text-feature-${i}`}>
                    {f.title}
                  </h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* How It Works */}
        <section className="pb-12 sm:pb-16">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-center text-foreground mb-8">
            How It Works
          </h2>
          <div className="grid gap-6 sm:grid-cols-3 max-w-3xl mx-auto">
            {[
              { step: "1", title: "Open the App", desc: "No sign-up needed to start listening. Jump right into today's reading." },
              { step: "2", title: "Listen & Walk", desc: "Hit play on the audio Bible. Walk, drive, or just sit — let Scripture fill your day." },
              { step: "3", title: "Track & Grow", desc: "Sign in to track your hours, join the community, and see your growth over time." },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center mx-auto mb-3 text-xl font-bold">
                  {item.step}
                </div>
                <h3 className="font-display font-bold text-foreground mb-1">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Sign Up */}
        <section id="signup" className="pb-12 sm:pb-16">
          <Card className="bg-card border-border max-w-lg mx-auto">
            <CardContent className="p-6 sm:p-8">
              {subscribed ? (
                <div className="text-center space-y-5">
                  <div className="w-14 h-14 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                    <CheckCircle className="w-7 h-7 text-green-500" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-display font-bold text-foreground mb-2" data-testid="text-signup-success">
                      You're in!
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Welcome to the family. You'll start receiving daily updates soon.
                    </p>
                  </div>
                  <div className="bg-primary/10 border border-primary/20 rounded-xl p-5 space-y-3">
                    <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center mx-auto">
                      <UserPlus className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">One more step</h3>
                    <p className="text-sm text-muted-foreground">
                      Create a free account to track your listening progress, join the community leaderboard, and save your reading history.
                    </p>
                    <a
                      href="/api/login"
                      className="inline-flex items-center justify-center gap-2 w-full bg-primary text-primary-foreground px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                      data-testid="button-create-account"
                    >
                      <LogIn className="w-4 h-4" />
                      Create My Free Account
                    </a>
                    <button
                      onClick={() => window.location.href = '/'}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                      data-testid="button-skip-account"
                    >
                      Maybe later — start listening now
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="text-center mb-6">
                    <Bell className="w-8 h-8 text-primary mx-auto mb-3" />
                    <h2 className="text-2xl font-display font-bold text-foreground mb-2" data-testid="text-signup-heading">
                      Stay Connected
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Get daily Scripture reminders and community updates. Choose how you'd like to hear from us.
                    </p>
                  </div>
                  <form onSubmit={handleSubscribe} className="space-y-4">
                    <Input
                      placeholder="Your name (optional)"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      data-testid="input-subscribe-name"
                    />
                    <Input
                      type="email"
                      placeholder="Your email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      data-testid="input-subscribe-email"
                    />
                    <Input
                      type="tel"
                      placeholder="Phone number (for WhatsApp)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      data-testid="input-subscribe-phone"
                    />
                    <div className="space-y-3 pt-1">
                      <p className="text-sm font-medium text-foreground">How would you like to hear from us?</p>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="wants-email"
                          checked={wantsEmail}
                          onCheckedChange={(checked) => setWantsEmail(checked === true)}
                          data-testid="checkbox-wants-email"
                        />
                        <Label htmlFor="wants-email" className="text-sm text-muted-foreground flex items-center gap-1.5 cursor-pointer">
                          <Mail className="w-4 h-4" /> Email updates
                        </Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="wants-whatsapp"
                          checked={wantsWhatsApp}
                          onCheckedChange={(checked) => setWantsWhatsApp(checked === true)}
                          data-testid="checkbox-wants-whatsapp"
                        />
                        <Label htmlFor="wants-whatsapp" className="text-sm text-muted-foreground flex items-center gap-1.5 cursor-pointer">
                          <Phone className="w-4 h-4" /> WhatsApp messages
                        </Label>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      className="w-full gap-2"
                      disabled={subscribeMutation.isPending}
                      data-testid="button-subscribe"
                    >
                      {subscribeMutation.isPending ? "Signing up..." : (
                        <>
                          <CheckCircle className="w-4 h-4" /> Sign Me Up
                        </>
                      )}
                    </Button>
                  </form>
                </>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Contact & Social */}
        <section className="pb-12 sm:pb-16 text-center">
          <h2 className="text-2xl font-display font-bold text-foreground mb-6">
            Connect With Us
          </h2>

          <a
            href="https://wa.me/1234567890"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="link-whatsapp"
          >
            <Button size="lg" className="gap-2 bg-green-600 hover:bg-green-700 text-white mb-6">
              <MessageCircle className="w-5 h-5" />
              Message Us on WhatsApp
            </Button>
          </a>

          <div className="flex items-center justify-center gap-6">
            {socialLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={`text-muted-foreground transition-colors ${link.color}`}
                data-testid={`link-social-${link.label.toLowerCase()}`}
              >
                <link.icon className="w-7 h-7" />
              </a>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="pb-12 sm:pb-20 text-center">
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-8 sm:p-12">
            <Footprints className="w-10 h-10 text-primary mx-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-foreground mb-3">
              Ready to Walk With Us?
            </h2>
            <p className="text-muted-foreground max-w-md mx-auto mb-6">
              Open the app and start listening today. Your time with Father starts now.
            </p>
            <a href="/">
              <Button size="lg" className="gap-2 text-base px-10" data-testid="button-enter-app-bottom">
                Enter The App <ArrowRight className="w-5 h-5" />
              </Button>
            </a>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border/40 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            The Upper Room — A free devotional platform for spiritual growth.
          </p>
        </footer>
      </div>
    </div>
  );
}
