import { useEffect, useRef, Component, type ReactNode, useState } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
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
import Leaderboard from "@/pages/Leaderboard";
import StartPage from "@/pages/StartPage";
import Onboarding from "@/pages/Onboarding";
import Friends from "@/pages/Friends";
import UserProfile from "@/pages/UserProfile";
import Join from "@/pages/Join";
import { Navigation } from "@/components/Navigation";
import { GlobalMiniPlayer } from "@/components/GlobalMiniPlayer";
import { GlobalAudioProvider, useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { ListeningSessionProvider } from "@/contexts/ListeningSessionContext";
import { MilestoneProvider } from "@/contexts/MilestoneContext";
import { MilestoneOverlay } from "@/components/MilestoneOverlay";
import { MilestoneDetector } from "@/components/MilestoneDetector";
import { useChapterTracking } from "@/hooks/use-chapter-tracking";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, X, MessageCircle } from "lucide-react";
import i18n from "@/lib/i18n";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { getPreAuthPlayerState, clearPreAuthPlayerState } from "@/lib/auth-utils";
import bgStars from "@assets/bible-stars.jpg";
import { initPushNotifications, recheckPushRegistration, setPushNavigate } from "@/lib/pushNotifications";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center p-6 text-center">
          <div className="text-amber-400 text-4xl mb-4">!</div>
          <h1 className="text-white text-xl font-bold mb-2">Something went wrong</h1>
          <p className="text-white/60 text-sm mb-6">The page could not load. Please try refreshing.</p>
          <button
            onClick={() => { window.location.reload(); }}
            className="px-6 py-2 bg-amber-500 text-white rounded-full text-sm font-medium"
          >
            Refresh
          </button>
          <p className="text-white/30 text-xs mt-6 max-w-xs break-all">{String((this.state.error as Error).message)}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

const WHATSAPP_NUMBER = "18458006491";

interface UserSettings {
  onboardingComplete?: boolean;
  language?: string;
  gender?: string;
  planType?: string;
  whatsappBannerDismissed?: boolean;
}

const DARK_NAV = 'hsl(220 35% 9%)';

function AppLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { t } = useTranslation();

  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (!settings) return;
    const savedLang = settings.language;
    if (!savedLang) return;

    const currentLang = i18n.language?.split('-')[0] || 'en';
    // What the browser/language-detector independently chose (before any settings override)
    const localStorageLang = (localStorage.getItem('i18nextLng') || '').split('-')[0];
    const supported = ['en', 'es', 'it'];

    // If settings say 'en' but the browser independently detected another supported language,
    // the 'en' is the old DB default, NOT an explicit user choice. Respect the browser's
    // language and silently correct the stored setting to match.
    if (
      savedLang === 'en' &&
      localStorageLang &&
      localStorageLang !== 'en' &&
      supported.includes(localStorageLang)
    ) {
      fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ language: localStorageLang }),
      }).catch(() => {});
      // Keep i18n at the browser-detected language — do not override
      return;
    }

    if (currentLang !== savedLang) {
      i18n.changeLanguage(savedLang);
      localStorage.setItem('i18nextLng', savedLang);
      document.documentElement.lang = savedLang;
      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    }
  }, [settings?.language]);


  const globalAudio = useGlobalAudio();
  const hasRestoredRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated || hasRestoredRef.current) return;
    hasRestoredRef.current = true;

    const saved = getPreAuthPlayerState();
    if (saved?.track?.audioUrl && !globalAudio.currentTrack) {
      globalAudio.loadTrack(saved.track, saved.currentTime || 0);
      clearPreAuthPlayerState();
    } else {
      clearPreAuthPlayerState();
    }

    apiRequest('POST', '/api/progress/recalculate', {}).then(() => {
      queryClient.invalidateQueries({ queryKey: ['/api/progress'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/books'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/chapters'] });
    }).catch(() => {});

    apiRequest('POST', '/api/progress/backfill-journey', {}).then(() => {
      queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] });
    }).catch(() => {});
  }, [isAuthenticated]);

  const [whatsappDismissedLocal, setWhatsappDismissedLocal] = useState(() => {
    return localStorage.getItem('whatsappBannerDismissed') === 'true';
  });

  const whatsappDismissed = whatsappDismissedLocal || (settings?.whatsappBannerDismissed === true);

  const dismissWhatsapp = () => {
    setWhatsappDismissedLocal(true);
    localStorage.setItem('whatsappBannerDismissed', 'true');
    if (isAuthenticated) {
      apiRequest('PATCH', '/api/user/settings', { whatsappBannerDismissed: true }).catch(() => {});
    }
  };

  const handleWhatsAppJoin = () => {
    const encoded = encodeURIComponent(t('banner.whatsappMessage'));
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

  if (isAuthenticated && !authLoading && !settingsLoading && settings?.onboardingComplete === false) {
    return <Onboarding />;
  }

  return (
    <div className="app-shell text-foreground font-sans relative">
      <div
        className="fixed inset-0 -z-10"
        style={{
          backgroundImage: `url(${bgStars})`,
          backgroundSize: "cover",
          backgroundPosition: "bottom center",
          backgroundAttachment: "scroll",
        }}
      />
      <div
        className="fixed inset-0 -z-10"
        style={{
          background: 'hsl(220 35% 9% / 0.72)',
        }}
      />
      {/* Safe-area dark caps — paint the status-bar and home-indicator bands
          with the app's dark navy so nothing bleeds white on iPhone.
          Body already has background:#081225 applied inline in index.html
          (before any CSS/JS loads), but these fixed divs reinforce it after
          React mounts and ensure the exact nav color is used at all times. */}
      <div
        className="fixed top-0 left-0 right-0 md:hidden pointer-events-none"
        style={{
          height: 'env(safe-area-inset-top, 0px)',
          background: DARK_NAV,
          zIndex: 1,
        }}
      />
      <div
        className="fixed bottom-0 left-0 right-0 md:hidden pointer-events-none"
        style={{
          height: 'max(env(safe-area-inset-bottom, 16px), 16px)',
          background: DARK_NAV,
          zIndex: 1,
        }}
      />
      <Navigation />
      <main className="md:pl-64 min-h-screen">
        <div className={`container mx-auto p-6 pt-env-safe max-w-6xl animate-fade-in ${globalAudio.currentTrack ? 'pb-40 md:pb-28' : 'pb-24 md:pb-8'}`}>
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
      <Route path="/walks">
        <Redirect to="/" />
      </Route>
      <Route path="/events">
        <Redirect to="/" />
      </Route>
      <Route path="/website">
        <Redirect to="/" />
      </Route>
      <Route path="/leaderboard">
        <AppLayout><Leaderboard /></AppLayout>
      </Route>
      <Route path="/friends">
        <AppLayout><Friends /></AppLayout>
      </Route>
      <Route path="/user/:userId">
        <AppLayout><UserProfile /></AppLayout>
      </Route>
      <Route path="/landing">
        <Redirect to="/start" />
      </Route>
      <Route path="/start">
        <StartPage />
      </Route>
      <Route path="/join/:code">
        <Join />
      </Route>
      <Route path="/join">
        <Join />
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function ChapterTracker() {
  useChapterTracking();
  return null;
}

function PushNotificationInitializer() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const initDoneRef = useRef(false);

  useEffect(() => {
    setPushNavigate(navigate);
  }, [navigate]);

  useEffect(() => {
    if (!isAuthenticated || initDoneRef.current) return;
    initDoneRef.current = true;
    initPushNotifications().catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) return;
    recheckPushRegistration().catch(() => {});
  }, [isAuthenticated]);

  return null;
}

function App() {
  const isNativeIOS = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

  useEffect(() => {
    if (!isNativeIOS) return;
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#081225' }).catch(() => {});
  }, [isNativeIOS]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <GlobalAudioProvider>
          <ListeningSessionProvider>
            <MilestoneProvider>
              <TooltipProvider>
                <Toaster />
                <Router />
                <GlobalMiniPlayer />
                <ChapterTracker />
                <MilestoneDetector />
                <MilestoneOverlay />
                <PushNotificationInitializer />
              </TooltipProvider>
            </MilestoneProvider>
          </ListeningSessionProvider>
        </GlobalAudioProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
