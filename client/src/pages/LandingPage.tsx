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
  BookOpen, Headphones, Users, Globe,
  ArrowRight, CheckCircle, Footprints, Mail, Phone, LogIn, UserPlus, MessageCircle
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

  const socialLinks = [
    { icon: SiFacebook, label: "Facebook", href: "#", color: "hover:text-blue-500" },
    { icon: SiInstagram, label: "Instagram", href: "#", color: "hover:text-pink-500" },
    { icon: SiYoutube, label: "YouTube", href: "#", color: "hover:text-red-500" },
    { icon: SiTiktok, label: "TikTok", href: "#", color: "hover:text-foreground" },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">

        {/* Hero — Big, bold, emotional */}
        <section className="text-center pt-14 pb-6 sm:pt-24 sm:pb-10">
          <img
            src={logoImage}
            alt="The Upper Room"
            className="w-20 h-20 sm:w-28 sm:h-28 mx-auto rounded-2xl shadow-xl mb-6 object-cover"
            data-testid="img-landing-logo"
          />
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-bold text-primary mb-4 leading-tight" data-testid="text-landing-title">
            The Upper Room
          </h1>
          <p className="text-xl sm:text-2xl text-foreground font-medium max-w-xl mx-auto mb-3" data-testid="text-landing-subtitle">
            Today is the day you start changing your life.
          </p>
          <p className="text-base text-muted-foreground max-w-lg mx-auto mb-8">
            Listen to 5 chapters of the Bible every day. Walk with a global community. Completely free.
          </p>
          <a href="/">
            <Button size="lg" className="gap-2 text-base px-10 shadow-lg" data-testid="button-enter-app">
              Start Listening Now <ArrowRight className="w-5 h-5" />
            </Button>
          </a>
        </section>

        {/* Quick highlights — minimal, scannable */}
        <section className="pb-10 sm:pb-14">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
            {[
              { icon: BookOpen, label: "240-Day\nReading Plan" },
              { icon: Headphones, label: "Audio Bible\nwith Lock Screen" },
              { icon: Users, label: "Global\nCommunity" },
              { icon: Globe, label: "English, Spanish\n& Italian" },
            ].map((item, i) => (
              <div key={i} className="text-center p-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
                  <item.icon className="w-6 h-6 text-primary" />
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line leading-snug">{item.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works — 3 super simple steps */}
        <section className="pb-10 sm:pb-14">
          <div className="bg-card border border-border rounded-2xl p-6 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-display font-bold text-center text-foreground mb-6">
              It's Simple
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                { step: "1", text: "Open the website and press play" },
                { step: "2", text: "Listen while you walk, drive, or rest" },
                { step: "3", text: "Come back tomorrow and do it again" },
              ].map((item) => (
                <div key={item.step} className="flex items-center gap-3 sm:flex-col sm:text-center">
                  <div className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold flex-shrink-0">
                    {item.step}
                  </div>
                  <p className="text-sm text-muted-foreground">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Sign Up — clean and direct */}
        <section id="signup" className="pb-10 sm:pb-14">
          <Card className="bg-card border-border max-w-md mx-auto overflow-hidden">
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
                      Create a free account to track your progress and stay connected.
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
                  <div className="text-center mb-5">
                    <h2 className="text-xl font-display font-bold text-foreground mb-1" data-testid="text-signup-heading">
                      Get Daily Reminders
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      We'll send you a nudge each day so you never miss your time with God.
                    </p>
                  </div>
                  <form onSubmit={handleSubscribe} className="space-y-3">
                    <Input
                      placeholder="Your name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      data-testid="input-subscribe-name"
                    />
                    <Input
                      type="email"
                      placeholder="Email address"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      data-testid="input-subscribe-email"
                    />
                    <Input
                      type="tel"
                      placeholder="Phone (for WhatsApp)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      data-testid="input-subscribe-phone"
                    />
                    <div className="flex items-center gap-4 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Checkbox
                          id="wants-email"
                          checked={wantsEmail}
                          onCheckedChange={(checked) => setWantsEmail(checked === true)}
                          data-testid="checkbox-wants-email"
                        />
                        <Label htmlFor="wants-email" className="text-xs text-muted-foreground flex items-center gap-1 cursor-pointer">
                          <Mail className="w-3.5 h-3.5" /> Email
                        </Label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Checkbox
                          id="wants-whatsapp"
                          checked={wantsWhatsApp}
                          onCheckedChange={(checked) => setWantsWhatsApp(checked === true)}
                          data-testid="checkbox-wants-whatsapp"
                        />
                        <Label htmlFor="wants-whatsapp" className="text-xs text-muted-foreground flex items-center gap-1 cursor-pointer">
                          <Phone className="w-3.5 h-3.5" /> WhatsApp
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

        {/* 5:33 PM Walk CTA */}
        <section className="pb-10 sm:pb-14">
          <div className="bg-primary/5 border border-primary/20 rounded-2xl p-8 sm:p-10 text-center">
            <Footprints className="w-9 h-9 text-primary mx-auto mb-3" />
            <h2 className="text-xl sm:text-2xl font-display font-bold text-foreground mb-2">
              Walk With Us at 5:33 PM
            </h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto mb-5">
              Every evening, communities around the world step outside together to walk and listen to Scripture. Join them.
            </p>
            <a href="/">
              <Button size="lg" className="gap-2 px-8" data-testid="button-enter-app-bottom">
                Enter The Website <ArrowRight className="w-5 h-5" />
              </Button>
            </a>
          </div>
        </section>

        {/* Social + WhatsApp */}
        <section className="pb-10 sm:pb-14 text-center">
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
                <link.icon className="w-6 h-6" />
              </a>
            ))}
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-border/40 py-6 text-center">
          <p className="text-xs text-muted-foreground">
            The Upper Room — Completely free. No ads. No subscriptions. Just fellowship.
          </p>
        </footer>
      </div>
    </div>
  );
}
