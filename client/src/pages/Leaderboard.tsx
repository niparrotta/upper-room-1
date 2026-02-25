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
                <svg viewBox="0 0 2000 1000" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
                  <path d="M165,135 L185,120 L210,110 L240,105 L270,100 L310,95 L340,100 L370,90 L400,85 L430,90 L460,85 L480,95 L500,90 L520,100 L530,95 L540,110 L535,125 L525,140 L515,150 L520,165 L530,175 L540,185 L535,200 L525,210 L530,225 L540,240 L550,250 L555,265 L545,275 L530,280 L520,290 L510,300 L500,310 L490,315 L475,310 L460,305 L445,310 L435,320 L420,330 L410,340 L395,345 L380,350 L370,355 L355,350 L340,345 L330,340 L315,335 L300,330 L285,325 L275,315 L265,305 L255,295 L248,280 L242,265 L238,250 L235,235 L230,220 L225,210 L218,200 L210,190 L200,180 L190,170 L180,160 L170,150 Z" fill="currentColor" className="text-primary/30" />
                  <path d="M460,380 L475,370 L490,365 L510,370 L525,380 L535,395 L542,410 L548,430 L550,450 L548,470 L545,490 L540,510 L530,530 L520,550 L510,570 L500,585 L488,600 L475,615 L462,625 L448,635 L438,640 L425,638 L415,630 L408,618 L402,605 L398,590 L395,570 L393,550 L392,530 L395,510 L398,490 L405,470 L412,455 L420,440 L430,425 L440,410 L450,395 Z" fill="currentColor" className="text-primary/30" />
                  <path d="M870,115 L890,105 L910,100 L930,95 L955,100 L975,95 L1000,100 L1020,95 L1040,105 L1055,100 L1070,110 L1080,120 L1085,135 L1080,150 L1072,160 L1060,168 L1050,175 L1035,180 L1020,185 L1005,178 L990,172 L975,178 L960,185 L948,180 L935,175 L925,168 L915,175 L905,180 L892,175 L882,168 L875,155 L870,140 Z" fill="currentColor" className="text-primary/30" />
                  <path d="M890,200 L910,195 L930,200 L950,195 L970,205 L985,215 L998,230 L1008,248 L1015,268 L1018,290 L1018,315 L1015,338 L1008,358 L998,375 L985,390 L970,402 L955,412 L940,418 L925,420 L910,418 L898,412 L888,402 L878,388 L872,372 L868,355 L865,335 L865,315 L868,292 L872,272 L878,252 L885,235 L888,218 Z" fill="currentColor" className="text-primary/30" />
                  <path d="M1090,80 L1120,75 L1160,70 L1200,65 L1240,70 L1280,65 L1320,72 L1360,68 L1400,75 L1440,70 L1480,78 L1510,85 L1540,80 L1570,88 L1600,82 L1625,92 L1640,105 L1650,120 L1655,138 L1650,155 L1640,170 L1625,180 L1608,188 L1590,195 L1570,200 L1548,205 L1525,210 L1505,215 L1488,220 L1470,218 L1450,215 L1430,220 L1410,225 L1390,228 L1370,225 L1350,220 L1330,218 L1310,222 L1290,225 L1270,222 L1250,218 L1228,215 L1208,218 L1188,222 L1170,218 L1150,212 L1135,205 L1118,195 L1105,182 L1095,168 L1090,152 L1088,135 L1088,118 L1090,100 Z" fill="currentColor" className="text-primary/30" />
                  <path d="M1500,420 L1530,410 L1565,405 L1600,410 L1632,420 L1655,438 L1672,458 L1680,480 L1678,505 L1668,525 L1652,542 L1632,555 L1608,562 L1582,565 L1558,560 L1535,550 L1518,535 L1505,515 L1498,495 L1495,472 L1496,450 Z" fill="currentColor" className="text-primary/30" />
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
