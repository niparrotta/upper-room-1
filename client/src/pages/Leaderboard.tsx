import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Trophy, BookOpen, User, Settings, Loader2, Eye, EyeOff, Crown, Globe, Users, MapPin, Clock, Radio } from "lucide-react";
import type { LeaderboardEntry, GlobalListenerStats } from "@shared/schema";
import { getLevel } from "@/lib/levels";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function formatTime(seconds: number, t: (key: string, fallback?: string) => string): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}${t('time.hours')} ${minutes}${t('time.minutes')}`;
  }
  return `${minutes}${t('time.minutes')}`;
}

const rankColors = [
  "bg-yellow-500 text-white",
  "bg-gray-400 text-white",
  "bg-amber-600 text-white",
];

function ListenerMap({ locations }: { locations: GlobalListenerStats["listenerLocations"] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const map = L.map(mapRef.current, {
      center: [20, 0],
      zoom: 2,
      minZoom: 2,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '',
    }).addTo(map);

    mapInstance.current = map;

    return () => {
      map.remove();
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapInstance.current) return;

    const map = mapInstance.current;
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.CircleMarker) {
        map.removeLayer(layer);
      }
    });

    const validLocations = locations.filter(loc => {
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);
      return !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
    });

    validLocations.forEach(loc => {
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);

      L.circleMarker([lat, lng], {
        radius: 8,
        fillColor: 'hsl(45, 93%, 47%)',
        color: 'hsl(45, 93%, 60%)',
        weight: 2,
        opacity: 0.9,
        fillOpacity: 0.7,
      }).addTo(map).bindPopup(
        `<div style="font-family:system-ui,sans-serif;min-width:100px;">
          <strong>${loc.country}</strong>
          ${loc.city ? `<br/><span style="color:#999;font-size:12px;">${loc.city}</span>` : ''}
        </div>`
      );
    });

    if (validLocations.length > 0) {
      const bounds = L.latLngBounds(
        validLocations.map(loc => [parseFloat(loc.lat), parseFloat(loc.lng)] as [number, number])
      );
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 5 });
    }
  }, [locations]);

  return (
    <div
      ref={mapRef}
      className="w-full h-[280px] sm:h-[350px] rounded-xl overflow-hidden"
      data-testid="map-listeners"
    />
  );
}

export default function Leaderboard() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);

  const { data: entries, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard"],
  });

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ["/api/stats/global"],
    queryFn: () => fetch(`/api/stats/global?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });
  useLiveStats();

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
              <ListenerMap locations={globalStats.listenerLocations} />

              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider text-center mt-4" data-testid="text-community-stats-label">{t('community.communityStats', 'Community Stats')}</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-3">
                <div className="text-center" data-testid="stat-listening-now">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Radio className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {globalStats.listeningNow || 0}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('community.listeningNow', 'Listening now')}
                  </p>
                </div>
                <div className="text-center" data-testid="stat-listeners">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Users className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {globalStats.totalListenersAllTime}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('community.globalListeners', 'Global listeners')}
                  </p>
                </div>
                <div className="text-center" data-testid="stat-countries">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Globe className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">{globalStats.countriesCount}</p>
                  <p className="text-xs text-muted-foreground">{t('community.countries', 'Countries')}</p>
                </div>
                <div className="text-center" data-testid="stat-total-time">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-2xl font-display font-bold text-foreground">
                    {formatTime(globalStats.totalTimeAllTime, t)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t('community.totalTime', 'Total time')}
                  </p>
                </div>
              </div>

              {globalStats.listenerLocations.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {Array.from(new Set(globalStats.listenerLocations.map(loc => loc.country).filter(Boolean))).map((country, i) => (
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
            <a href={getLoginUrl()}>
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
                className={`bg-card/70 backdrop-blur-sm border-border transition-colors ${isTop3 ? 'border-primary/30' : 'border-primary/10'} ${!entry.isAnonymous ? 'cursor-pointer hover:border-primary/40 hover:bg-card/90' : ''}`}
                data-testid={`card-leaderboard-${index}`}
                onClick={() => { if (!entry.isAnonymous) navigate(`/user/${entry.userId}`); }}
              >
                <CardContent className="p-4 flex items-center gap-3 sm:gap-4">
                  <div className={`text-sm font-bold w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${isTop3 ? rankColors[index] : 'bg-muted text-muted-foreground'}`}>
                    {index === 0 ? <Crown className="w-4 h-4" /> : `#${index + 1}`}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {entry.profileImageUrl ? (
                      <img
                        src={entry.profileImageUrl}
                        alt={entry.displayName}
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).parentElement!.innerHTML = `<span class="text-xs font-bold text-primary">${entry.isAnonymous ? '?' : entry.displayName.charAt(0).toUpperCase()}</span>`; }}
                      />
                    ) : (
                      <span className="text-xs font-bold text-primary">
                        {entry.isAnonymous ? <User className="w-4 h-4" /> : entry.displayName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate text-sm" data-testid={`text-leaderboard-name-${index}`}>
                      {entry.displayName}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <BookOpen className="w-3 h-3" />
                        <span>{formatTime(entry.totalScriptureTime, t)} {t('community.listening')}</span>
                      </div>
                      <span className={`text-[10px] font-semibold ${getLevel(entry.journeyScore).color}`}>
                        {getLevel(entry.journeyScore).name}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 flex items-center gap-2">
                    <p className={`text-base font-bold ${isTop3 ? 'text-primary' : 'text-foreground'}`} data-testid={`text-leaderboard-time-${index}`}>
                      {formatTime(totalTime, t)}
                    </p>
                    {!entry.isAnonymous && (
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-muted-foreground/50" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    )}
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
