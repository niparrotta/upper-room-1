import { useEffect } from "react";
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Profile from "@/pages/Profile";
import Library from "@/pages/Library";
import ReadingLibrary from "@/pages/ReadingLibrary";
import Admin from "@/pages/Admin";
import Settings from "@/pages/Settings";
import WebsiteHome from "@/pages/WebsiteHome";
import AboutUs from "@/pages/AboutUs";
import LandingPage from "@/pages/LandingPage";
import Leaderboard from "@/pages/Leaderboard";
import StartPage from "@/pages/StartPage";
import WalksPage from "@/pages/WalksPage";
import { Navigation } from "@/components/Navigation";
import { GlobalMiniPlayer } from "@/components/GlobalMiniPlayer";
import { GlobalAudioProvider } from "@/contexts/GlobalAudioContext";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, LogIn, BookOpen, X, MessageCircle } from "lucide-react";
import { useState } from "react";
import i18n from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import bgStars from "@assets/bible-stars.jpg";

const WHATSAPP_NUMBER = "18458006491";

interface UserSettings {
  onboardingComplete?: boolean;
  language?: string;
  gender?: string;
}

function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const { t } = useTranslation();

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (!settings) return;
    const clientLang = i18n.language?.split('-')[0] || 'en';
    if ((!settings.language || settings.language === 'en') && clientLang !== 'en') {
      apiRequest('PATCH', '/api/user/settings', { language: clientLang }).catch(() => {});
    } else if (settings.language && settings.language !== clientLang) {
      i18n.changeLanguage(settings.language);
      localStorage.setItem('i18nextLng', settings.language);
      document.documentElement.lang = settings.language;
      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    }
  }, [settings?.language]);

  const [bannerDismissed, setBannerDismissed] = useState(() => {
    return sessionStorage.getItem('signInBannerDismissed') === 'true';
  });

  const dismissBanner = () => {
    setBannerDismissed(true);
    sessionStorage.setItem('signInBannerDismissed', 'true');
  };

  const [whatsappDismissed, setWhatsappDismissed] = useState(() => {
    return localStorage.getItem('whatsappBannerDismissed') === 'true';
  });

  const dismissWhatsapp = () => {
    setWhatsappDismissed(true);
    localStorage.setItem('whatsappBannerDismissed', 'true');
  };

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
    dismissWhatsapp();
  };

  return (
    <div className="min-h-screen text-foreground font-sans relative">
      <div
        className="fixed inset-0 -z-10"
        style={{
          backgroundImage: `url(${bgStars})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="fixed inset-0 -z-10 bg-background/90" />
      <Navigation />
      <main className="md:pl-64 min-h-screen">
        <div className="container mx-auto p-6 pt-16 md:pt-6 pb-24 md:pb-6 max-w-6xl animate-fade-in">
          {!isAuthenticated && !bannerDismissed && (
            <div className="mb-4 bg-gradient-to-r from-primary/15 to-primary/5 border border-primary/25 rounded-xl p-4 flex items-center gap-3 relative shadow-sm" data-testid="banner-sign-in">
              <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{t('banner.joinDaily')}</p>
                <p className="text-xs text-muted-foreground">{t('banner.joinDescription')}</p>
              </div>
              <a
                href="/api/login"
                className="flex-shrink-0 inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors shadow-md"
                data-testid="banner-sign-in-button"
              >
                <LogIn className="w-4 h-4" />
                {t('banner.signIn')}
              </a>
              <button
                onClick={dismissBanner}
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground p-1 rounded-md"
                data-testid="banner-dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {isAuthenticated && !whatsappDismissed && (
            <div className="mb-4 bg-gradient-to-r from-[#25D366]/15 to-[#25D366]/5 border border-[#25D366]/25 rounded-xl p-3 sm:p-4 relative shadow-sm" data-testid="banner-whatsapp">
              <button
                onClick={dismissWhatsapp}
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground p-1 rounded-md z-10"
                data-testid="banner-whatsapp-close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0 pr-6 sm:pr-0">
                  <div className="w-9 h-9 rounded-full bg-[#25D366]/20 flex items-center justify-center flex-shrink-0">
                    <MessageCircle className="w-4 h-4 text-[#25D366]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground leading-tight">{t('banner.whatsappTitle')}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 hidden sm:block">{t('banner.whatsappDescription')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 pl-12 sm:pl-0 flex-shrink-0">
                  <button
                    onClick={handleWhatsAppJoin}
                    className="inline-flex items-center gap-1.5 bg-[#25D366] text-white px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-[#20bd5a] transition-colors shadow-md"
                    data-testid="banner-whatsapp-join"
                  >
                    {t('banner.whatsappJoin')}
                  </button>
                  <button
                    onClick={dismissWhatsapp}
                    className="text-xs text-muted-foreground hover:text-foreground px-2 py-1"
                    data-testid="banner-whatsapp-dismiss"
                  >
                    {t('banner.whatsappDismiss')}
                  </button>
                </div>
              </div>
            </div>
          )}
          {children}
        </div>
      </main>
    </div>
  );
}

function AdminRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated || !user?.isAdmin) {
    return <Redirect to="/" />;
  }

  return (
    <AppLayout>
      <Admin />
    </AppLayout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/">
        <AppLayout><Home /></AppLayout>
      </Route>
      <Route path="/library">
        <AppLayout><Library /></AppLayout>
      </Route>
      <Route path="/reading-library">
        <AppLayout><ReadingLibrary /></AppLayout>
      </Route>
      <Route path="/profile">
        <AppLayout><Profile /></AppLayout>
      </Route>
      <Route path="/admin">
        <AdminRoute />
      </Route>
      <Route path="/settings">
        <AppLayout><Settings /></AppLayout>
      </Route>
      <Route path="/events">
        <AppLayout><WebsiteHome /></AppLayout>
      </Route>
      <Route path="/website">
        <Redirect to="/events" />
      </Route>
      <Route path="/leaderboard">
        <AppLayout><Leaderboard /></AppLayout>
      </Route>
      <Route path="/about">
        <AppLayout><AboutUs /></AppLayout>
      </Route>
      <Route path="/landing">
        <LandingPage />
      </Route>
      <Route path="/start">
        <StartPage />
      </Route>
      <Route path="/walks">
        <WalksPage />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <GlobalAudioProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
          <GlobalMiniPlayer />
        </TooltipProvider>
      </GlobalAudioProvider>
    </QueryClientProvider>
  );
}

export default App;
