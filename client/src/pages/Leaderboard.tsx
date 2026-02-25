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
                <svg viewBox="0 0 1000 500" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
                  {/* North America */}
                  <path d="M120,60 L160,55 L200,65 L230,58 L250,70 L260,90 L270,85 L290,95 L280,110 L270,120 L260,115 L250,125 L255,140 L265,150 L260,165 L250,175 L240,180 L235,195 L225,210 L210,215 L195,210 L180,215 L170,225 L160,230 L150,225 L145,215 L140,220 L130,225 L120,215 L115,200 L110,180 L105,160 L100,140 L95,120 L100,100 L110,80 Z" fill="currentColor" className="text-primary/40" />
                  {/* South America */}
                  <path d="M200,250 L220,245 L240,250 L255,260 L265,275 L270,295 L275,315 L270,335 L265,355 L255,370 L245,385 L230,395 L220,400 L210,395 L200,380 L195,360 L190,340 L185,320 L183,300 L185,280 L190,265 Z" fill="currentColor" className="text-primary/40" />
                  {/* Europe */}
                  <path d="M440,65 L460,60 L480,65 L500,58 L520,65 L530,75 L535,90 L530,100 L520,110 L510,115 L500,120 L490,125 L480,120 L470,115 L460,120 L450,115 L445,100 L440,85 Z" fill="currentColor" className="text-primary/40" />
                  {/* Africa */}
                  <path d="M450,140 L470,135 L490,140 L510,145 L525,155 L535,170 L540,190 L542,210 L540,235 L535,260 L525,280 L510,295 L495,305 L480,310 L465,305 L455,295 L445,280 L440,260 L438,235 L440,210 L442,190 L445,170 L448,155 Z" fill="currentColor" className="text-primary/40" />
                  {/* Asia */}
                  <path d="M550,50 L580,45 L620,50 L660,45 L700,55 L740,50 L780,60 L810,55 L840,65 L860,80 L870,100 L865,120 L855,135 L840,145 L820,150 L800,155 L780,160 L760,155 L740,160 L720,155 L700,160 L680,155 L660,150 L640,155 L620,150 L600,145 L580,140 L565,130 L555,115 L548,95 L545,75 Z" fill="currentColor" className="text-primary/40" />
                  {/* Australia */}
                  <path d="M770,280 L800,275 L830,280 L855,290 L870,305 L875,320 L870,340 L855,350 L835,355 L815,352 L795,345 L780,335 L770,320 L768,300 Z" fill="currentColor" className="text-primary/40" />
                </svg>
                {globalStats.listenerLocations.map((loc, i) => {
                  const lat = parseFloat(loc.lat);
                  const lng = parseFloat(loc.lng);
                  if (isNaN(lat) || isNaN(lng) || (lat === 0 && lng === 0)) return null;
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
