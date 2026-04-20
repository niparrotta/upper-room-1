import { useEffect, useRef, Component, type ReactNode, lazy, Suspense } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

// Lazy helper with automatic retry on network stall (up to 2 retries)
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(() => {
    const attempt = (retriesLeft: number): Promise<{ default: T }> =>
      factory().catch((err) => {
        if (retriesLeft <= 0) throw err;
        return new Promise((resolve) => setTimeout(resolve, 1200)).then(() =>
          attempt(retriesLeft - 1)
        );
      });
    return attempt(2);
  });
}

const NotFound = lazyWithRetry(() => import("@/pages/not-found"));
const Home = lazyWithRetry(() => import("@/pages/Home"));
const Profile = lazyWithRetry(() => import("@/pages/Profile"));
const Library = lazyWithRetry(() => import("@/pages/Library"));
const ReadingLibrary = lazyWithRetry(() => import("@/pages/ReadingLibrary"));
const Admin = lazyWithRetry(() => import("@/pages/Admin"));
const Settings = lazyWithRetry(() => import("@/pages/Settings"));
const Leaderboard = lazyWithRetry(() => import("@/pages/Leaderboard"));
const StartPage = lazyWithRetry(() => import("@/pages/StartPage"));
const RecoverPage = lazyWithRetry(() => import("@/pages/RecoverPage"));
const SetPasswordPage = lazyWithRetry(() => import("@/pages/SetPasswordPage"));
const Onboarding = lazyWithRetry(() => import("@/pages/Onboarding"));
const Friends = lazyWithRetry(() => import("@/pages/Friends"));
const UserProfile = lazyWithRetry(() => import("@/pages/UserProfile"));
const InnerRoom = lazyWithRetry(() => import("@/pages/InnerRoom"));
import { Navigation, MobileBottomNav } from "@/components/Navigation";
import { GlobalMiniPlayer } from "@/components/GlobalMiniPlayer";
import { GlobalAudioProvider, useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { RealtimeProvider } from "@/contexts/RealtimeContext";
import { LevelUpProvider } from "@/contexts/LevelUpContext";
import { LevelUpOverlay } from "@/components/LevelUpOverlay";
import { LevelUpDetector } from "@/components/LevelUpDetector";
import { useChapterTracking } from "@/hooks/use-chapter-tracking";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import i18n from "@/lib/i18n";
import { apiRequest } from "@/lib/queryClient";
import { getPreAuthPlayerState, clearPreAuthPlayerState } from "@/lib/auth-utils";
import { initPushNotifications, recheckPushRegistration, setPushNavigate } from "@/lib/pushNotifications";

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div
        className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{
          borderColor: 'hsl(44 65% 55% / 0.18)',
          borderTopColor: 'hsl(44 65% 55% / 0.85)',
        }}
      />
    </div>
  );
}

function FullScreenLoader() {
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: 'hsl(220 35% 8%)' }}
    >
      <div
        className="w-10 h-10 rounded-full border-2 animate-spin"
        style={{
          borderColor: 'hsl(44 65% 55% / 0.18)',
          borderTopColor: 'hsl(44 65% 55% / 0.85)',
        }}
      />
    </div>
  );
}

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

interface UserSettings {
  onboardingComplete?: boolean;
  language?: string;
  gender?: string;
}


function AppLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  useEffect(() => {
    sessionStorage.setItem('app_has_history', '1');
  }, []);

  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (!settings) return;
    const savedLang = settings.language;
    if (!savedLang) return;

    let localStorageLang = '';
    try {
      localStorageLang = (localStorage.getItem('i18nextLng') || '').split('-')[0];
    } catch {}

    const currentLang = i18n.language?.split('-')[0] || 'en';
    const supported = ['en', 'es', 'it'];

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
      return;
    }

    if (currentLang !== savedLang) {
      i18n.changeLanguage(savedLang);
      try { localStorage.setItem('i18nextLng', savedLang); } catch {}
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

  // Show a visible loading screen while auth is resolving — prevents blank screen on slow connections
  if (authLoading) {
    return <FullScreenLoader />;
  }

  if (isAuthenticated && !settingsLoading && settings?.onboardingComplete === false) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Onboarding />
      </Suspense>
    );
  }

  return (
    <div className="app-shell text-foreground font-sans">
      <Navigation />
      <main className="app-content md:pl-64 md:min-h-screen">
        <div className={`w-full pt-env-safe px-4 animate-fade-in ${globalAudio.currentTrack ? 'pb-40 md:pb-28' : 'pb-24 md:pb-8'}`}>
          {children}
        </div>
      </main>
      <MobileBottomNav />
    </div>
  );
}

function AdminRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return <FullScreenLoader />;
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
      <Route path="/inner-room">
        <Suspense fallback={<PageLoader />}><InnerRoom /></Suspense>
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
      <Route path="/recover">
        <Suspense fallback={<PageLoader />}><RecoverPage /></Suspense>
      </Route>
      <Route path="/set-password">
        <Suspense fallback={<PageLoader />}><SetPasswordPage /></Suspense>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function ChapterTracker() {
  useChapterTracking();
  return null;
}

// Module-level flag — recheckPushRegistration runs at most once per page load
let pushRecheckDone = false;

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
    if (!isAuthenticated || pushRecheckDone) return;
    pushRecheckDone = true;
    recheckPushRegistration().catch(() => {});
  }, [isAuthenticated]);

  return null;
}

function App() {
  // Capacitor status bar — dynamic import so a failed import never crashes the module
  useEffect(() => {
    (async () => {
      try {
        const { Capacitor } = await import('@capacitor/core');
        if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'ios') return;
        const { StatusBar, Style } = await import('@capacitor/status-bar');
        StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
        StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      } catch {}
    })();
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider>
        <GlobalAudioProvider>
            <LevelUpProvider>
              <TooltipProvider>
                <Toaster />
                <Suspense fallback={<FullScreenLoader />}>
                  <Router />
                </Suspense>
                <GlobalMiniPlayer />
                <ChapterTracker />
                <LevelUpDetector />
                <LevelUpOverlay />
                <PushNotificationInitializer />
              </TooltipProvider>
            </LevelUpProvider>
        </GlobalAudioProvider>
        </RealtimeProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
