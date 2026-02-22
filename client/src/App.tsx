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

function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ['/api/user/settings'],
    enabled: isAuthenticated
  });

  useEffect(() => {
    if (settings?.language && settings.language !== i18n.language) {
      i18n.changeLanguage(settings.language);
      localStorage.setItem('i18nextLng', settings.language);
      document.documentElement.lang = settings.language;
      queryClient.invalidateQueries({ queryKey: ['/api/bible'] });
    }
  }, [settings?.language]);

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <Navigation />
      <main className="md:pl-64 min-h-screen">
        <div className="container mx-auto p-6 pt-16 md:pt-6 pb-24 md:pb-6 max-w-6xl animate-fade-in">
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
