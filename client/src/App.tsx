import { useEffect, useRef, Component, type ReactNode, lazy, Suspense } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

const NotFound = lazy(() => import("@/pages/not-found"));
const Home = lazy(() => import("@/pages/Home"));
const Profile = lazy(() => import("@/pages/Profile"));
const Library = lazy(() => import("@/pages/Library"));
const ReadingLibrary = lazy(() => import("@/pages/ReadingLibrary"));
const Admin = lazy(() => import("@/pages/Admin"));
const Settings = lazy(() => import("@/pages/Settings"));
const Leaderboard = lazy(() => import("@/pages/Leaderboard"));
const StartPage = lazy(() => import("@/pages/StartPage"));
const RecoverPage = lazy(() => import("@/pages/RecoverPage"));
const SetPasswordPage = lazy(() => import("@/pages/SetPasswordPage"));
const Onboarding = lazy(() => import("@/pages/Onboarding"));
const Friends = lazy(() => import("@/pages/Friends"));
const UserProfile = lazy(() => import("@/pages/UserProfile"));
const InnerRoom = lazy(() => import("@/pages/InnerRoom"));
const Gatherings = lazy(() => import("@/pages/Gatherings"));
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
import { initPushNotifications, ensurePushTokenPostedToServer, setPushNavigate } from "@/lib/pushNotifications";

import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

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
  timezone?: string | null;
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

    const currentLang = i18n.language?.split('-')[0] || 'en';

    if (currentLang !== savedLang) {
      i18n.changeLanguage(savedLang);
      localStorage.setItem('i18nextLng', savedLang);
      document.documentElement.lang = savedLang;
      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    }
  }, [settings?.language]);


  const globalAudio = useGlobalAudio();
  const hasRestoredRef = useRef(false);
  const timezoneSyncedRef = useRef(false);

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

  useEffect(() => {
    if (!isAuthenticated) {
      timezoneSyncedRef.current = false;
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !settings || timezoneSyncedRef.current) return;
    timezoneSyncedRef.current = true;
    const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detectedTimezone && detectedTimezone !== settings.timezone) {
      apiRequest('PATCH', '/api/user/settings', { timezone: detectedTimezone })
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
          queryClient.invalidateQueries({ queryKey: ['/api/user/settings'] });
        })
        .catch(() => {});
    }
  }, [isAuthenticated, settings]);

  if (isAuthenticated && !authLoading && !settingsLoading && settings?.onboardingComplete === false) {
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

function GatheringsLayout({ children }: { children: ReactNode }) {
  const globalAudio = useGlobalAudio();
  const isNativeIOS = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  return (
    <div className="app-shell text-foreground font-sans" style={{ width: '100%', background: '#0a0f1e', minHeight: '100dvh' }}>
      {isNativeIOS && <IOSStatusBarCover />}
      <Navigation />
      <main className="app-content md:pl-64 md:min-h-screen" style={{ overscrollBehavior: 'none' }}>
        <div className={`w-full pt-env-safe animate-fade-in ${globalAudio.currentTrack ? 'gatherings-pb-audio' : 'gatherings-pb'}`}>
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
    return (
      <div className="min-h-screen flex items-center justify-center">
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
      <Route path="/inner-room">
        <Suspense fallback={<PageLoader />}><InnerRoom /></Suspense>
      </Route>
      <Route path="/sunday-room">
        <Redirect to="/gatherings" />
      </Route>
      <Route path="/gatherings">
        <GatheringsLayout>
          <Suspense fallback={<PageLoader />}><Gatherings /></Suspense>
        </GatheringsLayout>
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

function PushNotificationInitializer() {
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const nativeInitDoneRef = useRef(false);

  useEffect(() => {
    setPushNavigate(navigate);
  }, [navigate]);

  // Phase 1: native registration — runs immediately on app launch, no auth required.
  // Requests OS permission, sets up listeners, saves the device token locally, and
  // attempts to post it to the server. The registration listener posts immediately
  // if auth is already complete; otherwise Phase 2 retries once auth is confirmed.
  useEffect(() => {
    if (nativeInitDoneRef.current) return;
    nativeInitDoneRef.current = true;
    initPushNotifications().catch(() => {});
  }, []);

  // Phase 2: belt-and-suspenders server post — fires when auth resolves.
  // Covers the race where auth completes before the native registration callback
  // fires (common on first install). /api/push/register is idempotent so posting
  // twice is safe. No one-shot guard: if the user logs out and back in, we re-post.
  useEffect(() => {
    if (!isAuthenticated) return;
    ensurePushTokenPostedToServer().catch(() => {});
  }, [isAuthenticated]);

  return null;
}

function IOSStatusBarCover() {
  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 'env(safe-area-inset-top, 0px)',
        zIndex: 9999,
        pointerEvents: 'none',
        background: '#0a0f1e',
      }}
    />
  );
}

function App() {
  const isNativeIOS = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';

  useEffect(() => {
    if (!isNativeIOS) return;
    StatusBar.setOverlaysWebView({ overlay: true }).catch(() => {});
    StatusBar.setStyle({ style: Style.Light }).catch(() => {});
  }, [isNativeIOS]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RealtimeProvider>
        <GlobalAudioProvider>
            <LevelUpProvider>
              <TooltipProvider>
                <Toaster />
                <Suspense fallback={<PageLoader />}>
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
