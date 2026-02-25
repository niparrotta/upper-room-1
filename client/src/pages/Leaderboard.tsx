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

const LAND_DOTS: [number, number][] = [
  // North America - Canada
  [60,-135],[60,-120],[60,-105],[60,-90],[60,-75],[55,-130],[55,-120],[55,-110],[55,-100],[55,-90],[55,-80],[55,-70],
  [50,-130],[50,-125],[50,-120],[50,-115],[50,-110],[50,-105],[50,-100],[50,-95],[50,-90],[50,-85],[50,-80],[50,-75],[50,-65],
  [45,-125],[45,-120],[45,-115],[45,-110],[45,-105],[45,-100],[45,-95],[45,-90],[45,-85],[45,-80],[45,-75],[45,-70],[45,-65],
  // North America - USA
  [40,-125],[40,-120],[40,-115],[40,-110],[40,-105],[40,-100],[40,-95],[40,-90],[40,-85],[40,-80],[40,-75],
  [35,-120],[35,-115],[35,-110],[35,-105],[35,-100],[35,-95],[35,-90],[35,-85],[35,-80],[35,-75],
  [30,-115],[30,-105],[30,-100],[30,-95],[30,-90],[30,-85],[30,-80],
  [25,-110],[25,-105],[25,-100],[25,-80],
  // Central America & Caribbean
  [20,-105],[20,-100],[20,-90],[20,-75],[15,-90],[15,-85],[10,-85],[10,-75],[10,-65],
  // South America
  [5,-75],[5,-70],[5,-60],[5,-55],[0,-80],[0,-75],[0,-70],[0,-65],[0,-60],[0,-55],[0,-50],
  [-5,-80],[-5,-75],[-5,-70],[-5,-65],[-5,-60],[-5,-55],[-5,-50],[-5,-45],[-5,-40],[-5,-35],
  [-10,-75],[-10,-70],[-10,-65],[-10,-60],[-10,-55],[-10,-50],[-10,-45],[-10,-40],[-10,-35],
  [-15,-75],[-15,-70],[-15,-65],[-15,-60],[-15,-55],[-15,-50],[-15,-45],[-15,-40],
  [-20,-70],[-20,-65],[-20,-60],[-20,-55],[-20,-50],[-20,-45],[-20,-40],
  [-25,-70],[-25,-65],[-25,-60],[-25,-55],[-25,-50],[-25,-45],
  [-30,-70],[-30,-65],[-30,-60],[-30,-55],[-30,-50],
  [-35,-72],[-35,-68],[-35,-63],[-35,-58],
  [-40,-72],[-40,-68],[-40,-65],
  [-45,-72],[-45,-68],[-50,-73],[-50,-70],[-55,-70],[-55,-68],
  // Europe
  [70,25],[70,30],[65,15],[65,20],[65,25],[65,30],
  [60,-10],[60,5],[60,10],[60,15],[60,20],[60,25],[60,30],[60,35],[60,40],[60,45],[60,50],
  [55,-10],[55,-5],[55,0],[55,5],[55,10],[55,15],[55,20],[55,25],[55,30],[55,35],[55,40],[55,45],[55,50],
  [50,-10],[50,-5],[50,0],[50,5],[50,10],[50,15],[50,20],[50,25],[50,30],[50,35],[50,40],[50,45],[50,50],
  [45,-10],[45,-5],[45,0],[45,5],[45,10],[45,15],[45,20],[45,25],[45,30],[45,35],[45,40],
  [40,-10],[40,-5],[40,0],[40,5],[40,10],[40,15],[40,20],[40,25],[40,30],[40,35],[40,40],
  [35,-5],[35,0],[35,5],[35,10],[35,15],[35,20],[35,25],[35,30],[35,35],
  // Africa
  [35,-5],[35,0],[35,5],[35,10],[30,0],[30,5],[30,10],[30,15],[30,20],[30,25],[30,30],[30,35],
  [25,-15],[25,-10],[25,0],[25,5],[25,10],[25,15],[25,20],[25,25],[25,30],[25,35],
  [20,-15],[20,-10],[20,-5],[20,0],[20,5],[20,10],[20,15],[20,20],[20,25],[20,30],[20,35],[20,40],
  [15,-15],[15,-10],[15,-5],[15,0],[15,5],[15,10],[15,15],[15,20],[15,25],[15,30],[15,35],[15,40],[15,45],
  [10,-15],[10,-10],[10,-5],[10,0],[10,5],[10,10],[10,15],[10,20],[10,25],[10,30],[10,35],[10,40],[10,45],
  [5,-10],[5,-5],[5,0],[5,5],[5,10],[5,15],[5,20],[5,25],[5,30],[5,35],[5,40],
  [0,10],[0,15],[0,20],[0,25],[0,30],[0,35],[0,40],
  [-5,12],[-5,15],[-5,20],[-5,25],[-5,30],[-5,35],[-5,40],
  [-10,15],[-10,20],[-10,25],[-10,30],[-10,35],[-10,40],
  [-15,15],[-15,20],[-15,25],[-15,30],[-15,35],[-15,40],[-15,45],
  [-20,15],[-20,20],[-20,25],[-20,30],[-20,35],[-20,45],
  [-25,15],[-25,20],[-25,25],[-25,30],[-25,35],[-25,45],
  [-30,18],[-30,22],[-30,27],[-30,30],
  [-35,20],[-35,25],[-35,28],
  // Asia - Russia
  [65,55],[65,60],[65,65],[65,70],[65,80],[65,90],[65,100],[65,110],[65,120],[65,130],[65,140],[65,150],[65,160],[65,170],
  [60,55],[60,60],[60,65],[60,70],[60,80],[60,90],[60,100],[60,110],[60,120],[60,130],[60,140],[60,150],[60,160],
  [55,55],[55,60],[55,65],[55,70],[55,80],[55,90],[55,100],[55,110],[55,120],[55,130],[55,140],
  [50,55],[50,60],[50,65],[50,70],[50,75],[50,80],[50,85],[50,90],[50,100],[50,110],[50,120],[50,130],
  // Asia - Middle East & Central
  [45,45],[45,50],[45,55],[45,60],[45,65],[45,70],[45,75],[45,80],[45,85],[45,90],
  [40,45],[40,50],[40,55],[40,60],[40,65],[40,70],[40,75],[40,80],[40,85],[40,90],[40,95],[40,100],[40,105],[40,110],[40,115],[40,120],
  [35,40],[35,45],[35,50],[35,55],[35,60],[35,65],[35,70],[35,75],[35,80],[35,85],[35,90],[35,95],[35,100],[35,105],[35,110],[35,115],[35,120],[35,125],[35,130],[35,135],[35,140],
  [30,30],[30,35],[30,45],[30,50],[30,55],[30,60],[30,65],[30,70],[30,75],[30,80],[30,85],[30,90],[30,95],[30,100],[30,105],[30,110],[30,115],[30,120],[30,130],
  [25,45],[25,50],[25,55],[25,60],[25,65],[25,70],[25,75],[25,80],[25,85],[25,90],[25,95],[25,100],[25,105],[25,110],[25,115],[25,120],
  // Asia - India & Southeast
  [20,70],[20,75],[20,80],[20,85],[20,90],[20,95],[20,100],[20,105],[20,110],
  [15,75],[15,80],[15,100],[15,105],[15,110],
  [10,77],[10,80],[10,100],[10,105],[10,110],[10,115],[10,120],[10,125],
  [5,80],[5,100],[5,105],[5,110],[5,115],[5,120],
  [0,100],[0,105],[0,110],[0,115],[0,120],[0,125],[0,130],[0,135],[0,140],
  [-5,105],[-5,110],[-5,115],[-5,120],[-5,125],[-5,130],[-5,135],[-5,140],
  [-8,110],[-8,115],[-8,120],[-8,125],[-8,130],[-8,135],[-8,140],
  // Japan & Korea
  [45,130],[45,135],[45,140],[45,145],[40,125],[40,130],[40,135],[40,140],
  [35,130],[35,135],[35,140],[30,130],[30,135],
  // Australia
  [-15,125],[-15,130],[-15,135],[-15,140],[-15,145],
  [-20,115],[-20,120],[-20,125],[-20,130],[-20,135],[-20,140],[-20,145],[-20,150],
  [-25,115],[-25,120],[-25,125],[-25,130],[-25,135],[-25,140],[-25,145],[-25,150],[-25,153],
  [-30,115],[-30,120],[-30,125],[-30,130],[-30,135],[-30,140],[-30,145],[-30,150],[-30,152],
  [-35,117],[-35,120],[-35,135],[-35,140],[-35,145],[-35,148],[-35,150],
  [-38,145],[-38,148],
  // New Zealand
  [-38,175],[-40,175],[-42,172],[-45,168],[-45,170],
  // Iceland & Greenland
  [65,-20],[65,-45],[65,-40],[70,-45],[70,-40],[70,-50],[75,-45],[75,-55],[75,-60],[75,-40],
];

function WorldDotMap() {
  return (
    <svg viewBox="0 0 360 180" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid meet">
      {LAND_DOTS.map(([lat, lng], i) => {
        const x = lng + 180;
        const y = 90 - lat;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={1.2}
            className="fill-primary/25"
          />
        );
      })}
    </svg>
  );
}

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
              <div className="relative w-full aspect-[2/1] rounded-xl overflow-hidden border border-primary/10" style={{ background: 'radial-gradient(ellipse at center, hsl(var(--primary) / 0.08) 0%, transparent 70%)' }}>
                <WorldDotMap />
                {globalStats.listenerLocations.map((loc, i) => {
                  const lat = parseFloat(loc.lat);
                  const lng = parseFloat(loc.lng);
                  if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) return null;
                  const x = ((lng + 180) / 360) * 100;
                  const y = ((90 - lat) / 180) * 100;
                  return (
                    <div
                      key={i}
                      className="absolute z-10"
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
                    {globalStats.totalListenersAllTime}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('community.listenersTotal', 'Total Listeners')}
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
                    {formatTime(globalStats.totalTimeAllTime)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('community.totalTime', 'Total Time')}
                  </p>
                </div>
              </div>

              {globalStats.listenerLocations.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {[...new Set(globalStats.listenerLocations.map(loc => loc.country).filter(Boolean))].map((country, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-xs bg-primary/10 text-primary px-2 py-1 rounded-full" data-testid={`location-tag-${i}`}>
                      <MapPin className="w-3 h-3" />
                      {country}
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
                placeholder={t('community.displayNamePlaceholder', 'Your name in the community')}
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
                {updateSettings.isPending ? t('community.saving', 'Saving...') : t('community.save', 'Save')}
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
