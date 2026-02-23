import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Trophy, BookOpen, User, Settings, Loader2, Eye, EyeOff, Crown, Globe, Users, MapPin, Clock } from "lucide-react";
import type { LeaderboardEntry, GlobalListenerStats } from "@shared/schema";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

const rankColors = [
  "bg-yellow-500 text-white",
  "bg-gray-400 text-white",
  "bg-amber-600 text-white",
];

export default function Leaderboard() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);

  const { data: entries, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard"],
  });

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ["/api/stats/global"],
    refetchInterval: 60000,
  });

  const { data: mySettings } = useQuery({
    queryKey: ["/api/leaderboard/settings"],
    enabled: isAuthenticated,
  });

  const updateSettings = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/leaderboard/settings", {
        displayName,
        isAnonymous,
        showOnLeaderboard,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard/settings"] });
      setShowSettings(false);
    },
  });

  const handleOpenSettings = () => {
    if (mySettings) {
      setDisplayName((mySettings as any).displayName || "");
      setIsAnonymous((mySettings as any).isAnonymous || false);
      setShowOnLeaderboard((mySettings as any).showOnLeaderboard ?? true);
    }
    setShowSettings(true);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-community-title">
              {t('community.title', 'Community')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('community.subtitle', 'See who\'s been spending time with FATHER')}
            </p>
          </div>
        </div>
        {isAuthenticated && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenSettings}
            data-testid="button-leaderboard-settings"
          >
            <Settings className="w-4 h-4 mr-1" />
            {t('community.mySettings', 'My Settings')}
          </Button>
        )}
      </div>

      {/* Global Stats & Map */}
      {globalStats && (
        <Card className="bg-card/70 backdrop-blur-sm border-primary/20 shadow-lg overflow-hidden" data-testid="card-global-stats">
          <CardContent className="p-0">
            <div className="relative bg-gradient-to-b from-primary/10 to-transparent p-6">
              <div className="relative w-full aspect-[2/1] rounded-xl overflow-hidden bg-background/30 border border-primary/10">
                <svg viewBox="0 0 1000 500" className="w-full h-full opacity-30">
                  <path d="M150,100 Q200,80 250,90 Q300,70 350,85 Q400,60 450,75 L460,80 Q470,75 480,85 Q500,60 520,80 Q540,70 560,85 Q580,90 600,80 Q620,75 640,90 Q660,70 680,85 Q700,80 720,95 L730,100 Q740,110 720,130 Q710,150 720,170 Q730,190 710,200 Q700,210 710,230 L700,240 Q690,250 680,240 Q670,250 660,240 L650,230 Q640,240 620,235 Q600,230 580,240 Q560,250 540,240 Q520,230 500,240 Q480,250 460,235 Q440,220 420,230 Q400,240 380,230 Q360,220 340,230 Q320,240 300,230 Q280,220 260,230 Q240,240 220,225 Q200,210 180,220 Q160,230 140,220 Q120,210 130,190 Q140,170 130,150 Q120,130 140,110 Z" fill="currentColor" className="text-primary/40" />
                  <path d="M700,120 Q720,110 740,115 Q760,100 780,110 Q800,95 820,105 Q840,100 860,115 Q880,110 890,125 L895,135 Q900,150 890,170 Q880,190 890,210 Q895,220 880,230 Q870,240 860,230 Q850,240 830,235 Q810,230 790,240 Q770,250 750,240 Q730,230 720,240 Q710,250 700,240 Q690,230 700,210 Q710,190 700,170 Q690,150 700,130 Z" fill="currentColor" className="text-primary/40" />
                  <path d="M440,250 Q460,240 480,250 Q500,240 520,255 Q540,260 560,250 Q580,240 600,255 Q620,260 630,270 L640,280 Q650,300 640,320 Q630,340 640,360 Q645,370 630,380 Q620,390 600,385 Q580,380 560,385 Q540,390 520,380 Q500,370 480,380 Q460,390 440,375 Q420,360 430,340 Q440,320 430,300 Q420,280 430,260 Z" fill="currentColor" className="text-primary/40" />
                  <path d="M200,300 Q220,290 240,295 Q260,280 280,290 Q300,280 320,295 Q340,300 350,310 L355,320 Q360,340 350,360 Q340,380 350,400 Q355,410 340,420 Q320,430 300,420 Q280,410 260,420 Q240,430 220,415 Q200,400 210,380 Q220,360 210,340 Q200,320 210,310 Z" fill="currentColor" className="text-primary/40" />
                </svg>
                {globalStats.listenerLocations.map((loc, i) => {
                  const lat = parseFloat(loc.lat);
                  const lng = parseFloat(loc.lng);
                  if (isNaN(lat) || isNaN(lng)) return null;
                  const x = ((lng + 180) / 360) * 100;
                  const y = ((90 - lat) / 180) * 100;
                  return (
                    <div
                      key={i}
                      className="absolute"
                      style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -50%)' }}
                      data-testid={`map-pin-${i}`}
                    >
                      <div className="w-3 h-3 bg-primary rounded-full shadow-lg shadow-primary/50 animate-pulse" />
                      <div className="absolute inset-0 w-3 h-3 bg-primary/30 rounded-full animate-ping" />
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-4 mt-5">
                <div className="text-center" data-testid="stat-listeners">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Users className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {globalStats.listenersToday > 0 ? globalStats.listenersToday : globalStats.totalListenersAllTime}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {globalStats.listenersToday > 0 ? t('community.listenersToday', 'Listening Today') : t('community.listenersTotal', 'Listeners')}
                  </p>
                </div>
                <div className="text-center" data-testid="stat-countries">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Globe className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{globalStats.countriesCount}</p>
                  <p className="text-xs text-muted-foreground">{globalStats.countriesCount === 1 ? t('community.country', 'Country') : t('community.countries', 'Countries')}</p>
                </div>
                <div className="text-center" data-testid="stat-time-today">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {globalStats.totalTimeToday > 0 ? formatTime(globalStats.totalTimeToday) : formatTime(globalStats.totalTimeAllTime)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {globalStats.totalTimeToday > 0 ? t('community.totalToday', 'Total Today') : t('community.totalTime', 'Total Time')}
                  </p>
                </div>
              </div>

              {globalStats.listenerLocations.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {globalStats.listenerLocations.map((loc, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-1 rounded-full" data-testid={`location-tag-${i}`}>
                      <MapPin className="w-3 h-3" />
                      {loc.city}, {loc.country}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Settings Panel */}
      {showSettings && (
        <Card className="bg-card border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('community.settingsTitle', 'Your Community Settings')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="display-name">{t('community.displayName', 'Display Name')}</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name in the community"
                data-testid="input-display-name"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-muted-foreground" />
                <Label htmlFor="anonymous">{t('community.stayAnonymous', 'Stay Anonymous')}</Label>
              </div>
              <Switch
                id="anonymous"
                checked={isAnonymous}
                onCheckedChange={setIsAnonymous}
                data-testid="switch-anonymous"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-muted-foreground" />
                <Label htmlFor="show">{t('community.showOnBoard', 'Show in Community')}</Label>
              </div>
              <Switch
                id="show"
                checked={showOnLeaderboard}
                onCheckedChange={setShowOnLeaderboard}
                data-testid="switch-show-leaderboard"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => updateSettings.mutate()}
                disabled={updateSettings.isPending}
                data-testid="button-save-settings"
              >
                {updateSettings.isPending ? "Saving..." : t('community.save', 'Save')}
              </Button>
              <Button variant="outline" onClick={() => setShowSettings(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Join Prompt for non-authenticated */}
      {!isAuthenticated && (
        <Card className="bg-card/60 backdrop-blur-sm border-primary/20">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-foreground font-medium">
                {t('community.joinPrompt', 'Sign in to track your time and appear in the community!')}
              </p>
            </div>
            <a href="/api/login">
              <Button size="sm" data-testid="button-signin-leaderboard">
                {t('nav.signIn', 'Sign In')}
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* Leaderboard List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !entries || entries.length === 0 ? (
        <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
          <CardContent className="p-8 text-center">
            <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium mb-2">
              {t('community.empty', 'No one in the community yet')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('community.emptyDesc', 'Start listening to Scripture and be the first to join!')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, index) => {
            const totalTime = entry.totalScriptureTime;
            const isTop3 = index < 3;
            return (
              <Card
                key={entry.userId}
                className={`bg-card/70 backdrop-blur-sm border-border ${isTop3 ? 'border-primary/30' : 'border-primary/10'}`}
                data-testid={`card-leaderboard-${index}`}
              >
                <CardContent className="p-4 flex items-center gap-3 sm:gap-4">
                  <div className={`text-sm font-bold w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${isTop3 ? rankColors[index] : 'bg-muted text-muted-foreground'}`}>
                    {index === 0 ? <Crown className="w-4 h-4" /> : `#${index + 1}`}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate text-sm" data-testid={`text-leaderboard-name-${index}`}>
                      {entry.displayName}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <BookOpen className="w-3 h-3" />
                      <span>{formatTime(entry.totalScriptureTime)} listening</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-base font-bold ${isTop3 ? 'text-primary' : 'text-foreground'}`} data-testid={`text-leaderboard-time-${index}`}>
                      {formatTime(totalTime)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="text-center py-4 mt-4">
        <p className="text-sm text-primary/80 font-semibold tracking-wide" data-testid="text-hashtags-leaderboard">
          #FatherFirst #TheUpperRoom #UpperRoomCommunity
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {t('share.hashtagReminderListening', 'Share your listening time with these hashtags')}
        </p>
      </div>
    </div>
  );
}
