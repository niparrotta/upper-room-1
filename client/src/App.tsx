import { useState, useEffect } from "react";
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Landing from "@/pages/Landing";
import Home from "@/pages/Home";
import Profile from "@/pages/Profile";
import Library from "@/pages/Library";
import ReadingLibrary from "@/pages/ReadingLibrary";
import Admin from "@/pages/Admin";
import Settings from "@/pages/Settings";
import VoiceCloning from "@/pages/VoiceCloning";
import Meditations from "@/pages/Meditations";
import Onboarding from "@/pages/Onboarding";
import TestPage from "@/pages/TestPage";
import { Navigation } from "@/components/Navigation";
import { GlobalMiniPlayer } from "@/components/GlobalMiniPlayer";
import { GlobalAudioProvider } from "@/contexts/GlobalAudioContext";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import i18n from "@/lib/i18n";

interface UserSettings {
  onboardingComplete?: boolean;
  language?: string;
  gender?: string;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [onboardingDone, setOnboardingDone] = useState(false);
  
  const { data: settings, isLoading: settingsLoading } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (settings?.language && settings.language !== i18n.language) {
      i18n.changeLanguage(settings.language);
      localStorage.setItem('i18nextLng', settings.language);
      // Update HTML lang attribute to match selected language
      document.documentElement.lang = settings.language;
      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    }
  }, [settings?.language]);

  if (isLoading || settingsLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/landing" />;
  }

  if (!onboardingDone && settings && !settings.onboardingComplete) {
    return <Onboarding onComplete={() => setOnboardingDone(true)} />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <Navigation />
      <main className="md:pl-64 min-h-screen">
        <div className="container mx-auto p-6 pb-24 md:pb-6 max-w-6xl animate-fade-in">
          <Component />
        </div>
      </main>
    </div>
  );
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return null;
  }

  return (
    <Switch>
      {/* Public Landing Page */}
      <Route path="/landing">
        {isAuthenticated ? <Redirect to="/" /> : <Landing />}
      </Route>

      {/* Protected Routes */}
      <Route path="/">
        <ProtectedRoute component={Home} />
      </Route>
      <Route path="/daily-meditations">
        <ProtectedRoute component={Meditations} />
      </Route>
      {/* Redirect old URL to new one */}
      <Route path="/meditations">
        <Redirect to="/daily-meditations" />
      </Route>
      <Route path="/library">
        <ProtectedRoute component={Library} />
      </Route>
      <Route path="/reading-library">
        <ProtectedRoute component={ReadingLibrary} />
      </Route>
      <Route path="/profile">
        <ProtectedRoute component={Profile} />
      </Route>
      <Route path="/admin">
        <ProtectedRoute component={Admin} />
      </Route>
      <Route path="/settings">
        <ProtectedRoute component={Settings} />
      </Route>
      <Route path="/voice-cloning">
        <Redirect to="/daily-meditations" />
      </Route>
      <Route path="/test-page">
        <ProtectedRoute component={TestPage} />
      </Route>
      
      {/* Fallbacks */}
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
