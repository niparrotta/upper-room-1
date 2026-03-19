import { useRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Trophy, User, Loader2, Crown, Globe, Users, Clock, Radio, UserPlus } from "lucide-react";
import type { TimedLeaderboardResponse, LeaderboardEntry, GlobalListenerStats } from "@shared/schema";
import { getTitleInfo, getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

function formatHours(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 3600))}h`;
}

function formatTime(seconds: number, _t?: (key: string, fallback?: string) => string): string {
  return `${formatHours(seconds)} today`;
}

function ListenerMap({ locations }: { locations: GlobalListenerStats["listenerLocations"] }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 80);
    return () => clearTimeout(timer);
  }, []);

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
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { attribution: '' }).addTo(map);
    mapInstance.current = map;
    return () => { map.remove(); mapInstance.current = null; };
  }, []);

  useEffect(() => {
    if (!mapInstance.current) return;
    const map = mapInstance.current;
    map.eachLayer((layer) => {
      if (layer instanceof L.Marker || layer instanceof L.CircleMarker) map.removeLayer(layer);
    });
    const validLocations = locations.filter(loc => {
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);
      return !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
    });
    validLocations.forEach(loc => {
      L.circleMarker([parseFloat(loc.lat), parseFloat(loc.lng)], {
        radius: 5, fillColor: 'hsl(45, 96%, 58%)', color: 'hsl(45, 96%, 72%)',
        weight: 1.5, opacity: 0.95, fillOpacity: 0.78,
      }).addTo(map).bindPopup(
        `<div style="font-family:system-ui,sans-serif;min-width:100px;"><strong>${loc.country}</strong>${loc.city ? `<br/><span style="color:#999;font-size:12px;">${loc.city}</span>` : ''}</div>`
      );
    });
    if (validLocations.length > 0) {
      const bounds = L.latLngBounds(validLocations.map(loc => [parseFloat(loc.lat), parseFloat(loc.lng)] as [number, number]));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 5 });
    }
  }, [locations]);

  return (
    <div
      className="relative w-full overflow-hidden rounded-xl"
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? 'translateY(0)' : 'translateY(6px)',
        transition: 'opacity 0.5s ease, transform 0.5s ease',
      }}
    >
      {/* Top gradient blending edge into page */}
      <div
        className="absolute top-0 left-0 right-0 h-8 z-10 pointer-events-none"
        style={{ background: 'linear-gradient(to bottom, hsl(var(--background) / 0.7), transparent)' }}
      />
      <div ref={mapRef} className="w-full h-[180px] sm:h-[200px]" data-testid="map-listeners" />
    </div>
  );
}

function RankBadge({ index }: { index: number }) {
  if (index === 0) return <Crown className="w-4 h-4 text-yellow-400 drop-shadow-[0_0_6px_rgba(250,204,21,0.6)]" />;
  if (index === 1) return <span className="text-slate-300 font-bold text-sm">2</span>;
  if (index === 2) return <span className="text-amber-500 font-bold text-sm">3</span>;
  return <span className="text-muted-foreground/50 font-semibold text-xs tabular-nums">{index + 1}</span>;
}

function LeaderRow({
  entry,
  index,
  onClick,
}: {
  entry: LeaderboardEntry;
  index: number;
  rank?: number;
  onClick?: () => void;
  highlight?: boolean;
}) {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const isTop3 = index < 3;
  const isClickable = !entry.isAnonymous && !!onClick;
  const entryTitleStyle = getTitleStyle(entry.currentTitle || 'Seeker');

  const top3Config = [
    {
      bg: 'hsl(48, 96%, 50%, 0.11)',
      border: 'hsl(48, 96%, 58%, 0.32)',
      shadow: '0 2px 18px hsl(48, 96%, 50%, 0.16), 0 1px 6px hsl(48, 96%, 50%, 0.08)',
      hoverShadow: '0 4px 26px hsl(48, 96%, 50%, 0.24), 0 1px 8px hsl(48, 96%, 50%, 0.12)',
      avatarBg: 'bg-yellow-400/15',
    },
    {
      bg: 'hsl(220, 15%, 62%, 0.09)',
      border: 'hsl(220, 15%, 65%, 0.22)',
      shadow: '0 2px 12px rgba(0,0,0,0.16)',
      hoverShadow: '0 4px 18px hsl(220, 15%, 65%, 0.20)',
      avatarBg: 'bg-slate-400/15',
    },
    {
      bg: 'hsl(30, 80%, 40%, 0.08)',
      border: 'hsl(30, 80%, 48%, 0.20)',
      shadow: '0 1px 8px rgba(0,0,0,0.10)',
      hoverShadow: '0 3px 14px hsl(30, 80%, 48%, 0.18)',
      avatarBg: 'bg-amber-600/15',
    },
  ];

  if (isTop3) {
    const cfg = top3Config[index];
    const combinedShadow = entryTitleStyle.boxShadow ? `${cfg.shadow}, ${entryTitleStyle.boxShadow}` : cfg.shadow;
    const combinedHoverShadow = entryTitleStyle.boxShadow ? `${cfg.hoverShadow}, ${entryTitleStyle.boxShadow}` : cfg.hoverShadow;
    return (
      <div
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 ${isClickable ? 'cursor-pointer active:scale-[0.975]' : ''}`}
        style={{
          background: cfg.bg,
          border: `1px solid ${cfg.border}`,
          boxShadow: combinedShadow,
        }}
        onMouseEnter={e => { (e.currentTarget as HTMLElement).style.boxShadow = combinedHoverShadow; }}
        onMouseLeave={e => { (e.currentTarget as HTMLElement).style.boxShadow = combinedShadow; }}
        onClick={() => { if (isClickable) onClick!(); }}
        data-testid={`row-leaderboard-${index}`}
      >
        <div className="w-6 flex items-center justify-center flex-shrink-0">
          <RankBadge index={index} />
        </div>

        <div className={`w-9 h-9 rounded-full ${cfg.avatarBg} flex items-center justify-center flex-shrink-0 overflow-hidden ring-1 ring-white/10`}>
          {entry.profileImageUrl ? (
            <img
              src={entry.profileImageUrl}
              alt={entry.displayName}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).parentElement!.innerHTML = `<span class="text-xs font-bold text-primary">${entry.isAnonymous ? '?' : entry.displayName.charAt(0).toUpperCase()}</span>`;
              }}
            />
          ) : (
            <span className="text-xs font-bold text-primary">
              {entry.isAnonymous ? <User className="w-3.5 h-3.5" /> : entry.displayName.charAt(0).toUpperCase()}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-sm text-foreground truncate leading-tight" data-testid={`text-leaderboard-name-${index}`}>
            {entry.displayName}
          </p>
          {(() => {
            const titleName = entry.currentTitle || 'Seeker';
            const info = getTitleInfo(titleName);
            const tTitle = t(getTitleI18nKey(titleName), titleName);
            return (
              <p className={`text-[10px] mt-0.5 ${
                index === 0 ? 'text-yellow-400/80' : index === 1 ? 'text-slate-400' : 'text-amber-500/80'
              }`} data-testid={`text-leaderboard-title-${index}`}>
                {tTitle} · {t('titles.stage', 'Stage')} {entry.currentStage ?? 1}
              </p>
            );
          })()}
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          <p className="font-semibold text-sm text-primary tabular-nums" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, t)}
          </p>
          {isClickable && (
            <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-muted-foreground/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-3 px-3 py-1.5 rounded-xl transition-all duration-150 border active:scale-[0.975]
        hover:bg-card/50
        ${isClickable ? 'cursor-pointer' : ''}
      `}
      style={{ borderColor: entryTitleStyle.borderColor, boxShadow: entryTitleStyle.boxShadow }}
      onClick={() => { if (isClickable) onClick!(); }}
      data-testid={`row-leaderboard-${index}`}
    >
      <div className="w-6 flex items-center justify-center flex-shrink-0">
        <RankBadge index={index} />
      </div>

      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
        {entry.profileImageUrl ? (
          <img
            src={entry.profileImageUrl}
            alt={entry.displayName}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              (e.target as HTMLImageElement).parentElement!.innerHTML = `<span class="text-xs font-bold text-primary">${entry.isAnonymous ? '?' : entry.displayName.charAt(0).toUpperCase()}</span>`;
            }}
          />
        ) : (
          <span className="text-xs font-bold text-primary">
            {entry.isAnonymous ? <User className="w-3.5 h-3.5" /> : entry.displayName.charAt(0).toUpperCase()}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="font-medium text-xs text-foreground/85 truncate leading-tight" data-testid={`text-leaderboard-name-${index}`}>
          {entry.displayName}
        </p>
        {(() => {
          const titleName = entry.currentTitle || 'Seeker';
          const info = getTitleInfo(titleName);
          const tTitle = t(getTitleI18nKey(titleName), titleName);
          return (
            <p className="text-[10px] mt-0.5 text-muted-foreground/50" data-testid={`text-leaderboard-title-${index}`}>
              {tTitle} · {t('titles.stage', 'Stage')} {entry.currentStage ?? 1}
            </p>
          );
        })()}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <p className="text-xs text-foreground/65 tabular-nums font-medium" data-testid={`text-leaderboard-time-${index}`}>
          {formatTime(entry.totalScriptureTime, t)}
        </p>
        {isClickable && (
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-muted-foreground/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        )}
      </div>
    </div>
  );
}

export default function Leaderboard() {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);

  const { data: leaderboard, isLoading } = useQuery<TimedLeaderboardResponse>({
    queryKey: ["/api/leaderboard", userTz],
    queryFn: () => fetch(`/api/leaderboard?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });

  const { data: globalStats } = useQuery<GlobalListenerStats>({
    queryKey: ["/api/stats/global"],
    queryFn: () => fetch(`/api/stats/global?tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
    refetchInterval: 120000,
  });
  useLiveStats();

  useEffect(() => {
    if (leaderboard?.entries?.length) {
      leaderboard.entries.forEach(e => {
        const idx = ['Seeker','Listener','Disciple','Builder','Shepherd','Overcomer'].indexOf(e.currentTitle ?? '');
        console.log(`[Community] userId=${e.userId} currentTitle=${e.currentTitle ?? 'n/a'} titleIndex=${idx}`);
      });
    }
  }, [leaderboard]);

  const rawEntries = leaderboard?.entries ?? [];
  const entries = rawEntries.filter(e => e.totalScriptureTime >= 60);
  const period = leaderboard?.period ?? '24h';
  const myRank = leaderboard?.myRank ?? null;
  const showYourPosition = isAuthenticated && myRank !== null && myRank.rank > 10;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-end justify-between pb-1">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-community-title">
            {t('community.title', 'Community')}
          </h1>
          <p className="text-sm text-muted-foreground/70">
            {t('community.subtitle', "See who's been spending time with FATHER")}
          </p>
        </div>
        <span
          className={`text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border transition-all duration-200 ${
            period === '24h'
              ? 'bg-primary/15 border-primary/35 text-primary'
              : 'bg-muted/40 border-border/60 text-muted-foreground'
          }`}
          style={period === '24h' ? { boxShadow: '0 0 10px hsl(var(--primary) / 0.22), 0 0 3px hsl(var(--primary) / 0.14)' } : {}}
        >
          {period === '24h' ? t('community.activeToday', 'Active Today') : t('community.activeWeek', 'This Week')}
        </span>
      </div>

      {/* Join Prompt for non-authenticated */}
      {!isAuthenticated && (
        <Card className="bg-card/60 backdrop-blur-sm border-primary/15">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <User className="w-4 h-4 text-primary" />
            </div>
            <p className="flex-1 text-sm text-foreground">
              {t('community.joinPrompt', 'Sign in to track your time and appear in the community!')}
            </p>
            <a href={getLoginUrl()}>
              <Button size="sm" data-testid="button-signin-leaderboard">
                {t('nav.signIn', 'Sign In')}
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* Leaderboard */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary/50" />
        </div>
      ) : entries.length === 0 ? (
        <Card className="bg-card/70 backdrop-blur-sm border-primary/15">
          <CardContent className="p-8 text-center">
            <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium mb-2">
              {t('community.empty', 'No activity yet')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('community.emptyDesc', 'Start listening to Scripture and be the first to join!')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-1">
          {/* Top 3 grouped visually */}
          {entries.slice(0, Math.min(3, entries.length)).length > 0 && (
            <div className="space-y-1.5 mb-2">
              {entries.slice(0, Math.min(3, entries.length)).map((entry, index) => (
                <LeaderRow
                  key={entry.userId}
                  entry={entry}
                  index={index}
                  onClick={() => {
                    if (!isAuthenticated) { setShowSignupPrompt(true); return; }
                    navigate(`/user/${entry.userId}?from=/leaderboard`);
                  }}
                />
              ))}
            </div>
          )}

          {/* Remaining rows */}
          {entries.slice(3).length > 0 && (
            <div className="space-y-0.5">
              {entries.slice(3).map((entry, i) => (
                <LeaderRow
                  key={entry.userId}
                  entry={entry}
                  index={i + 3}
                  onClick={() => {
                    if (!isAuthenticated) { setShowSignupPrompt(true); return; }
                    navigate(`/user/${entry.userId}?from=/leaderboard`);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Community Stats */}
      {globalStats && (
        <Card
          className="backdrop-blur-sm border-primary/18 shadow-sm"
          style={{ background: 'hsl(var(--card) / 0.72)' }}
          data-testid="card-global-stats"
        >
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-muted-foreground/60 uppercase tracking-wider mb-4" data-testid="text-community-stats-label">
              {t('community.communityStats', 'Community Stats')}
            </p>
            <div className="space-y-3">
              {/* Featured: Time in the Word */}
              <div className="flex items-center gap-3" data-testid="stat-total-time">
                <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Clock className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-foreground leading-tight">{formatHours(globalStats.totalTimeAllTime)}</p>
                  <p className="text-[10px] text-muted-foreground/60 leading-tight mt-0.5">{t('community.totalTime', 'Total time in the Word')}</p>
                </div>
              </div>
              {/* Secondary stats */}
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border/10">
                <div className="text-center" data-testid="stat-listening-now">
                  <Radio className={`w-3 h-3 mx-auto mb-1 ${(globalStats.listeningNow || 0) > 0 ? 'text-primary/60 animate-pulse' : 'text-muted-foreground/50'}`} />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.listeningNow || 0}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.listeningNow', 'Listening now')}</p>
                </div>
                <div className="text-center" data-testid="stat-listeners">
                  <Users className="w-3 h-3 text-muted-foreground/50 mx-auto mb-1" />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.totalListenersAllTime}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.globalListeners', 'Global listeners')}</p>
                </div>
                <div className="text-center" data-testid="stat-countries">
                  <Globe className="w-3 h-3 text-muted-foreground/50 mx-auto mb-1" />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.countriesCount}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.countries', 'Countries')}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* World Map */}
      {globalStats && globalStats.listenerLocations.length > 0 && (
        <Card
          className="backdrop-blur-sm border-primary/10 overflow-hidden shadow-sm"
          style={{ background: 'hsl(var(--card) / 0.60)' }}
        >
          <CardContent className="p-0">
            <ListenerMap locations={globalStats.listenerLocations} />
          </CardContent>
        </Card>
      )}

      {/* Signup Prompt Dialog */}
      <Dialog open={showSignupPrompt} onOpenChange={setShowSignupPrompt}>
        <DialogContent className="max-w-sm text-center space-y-4 py-8">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <UserPlus className="w-6 h-6 text-primary" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-display font-bold text-foreground">
              {t('community.signupTitle', 'Connect with Others')}
            </h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {t('community.signupPrompt', 'Create an account to connect with others in the Word')}
            </p>
          </div>
          <a href={getLoginUrl()} className="block">
            <Button className="w-full" data-testid="button-signup-prompt">
              {t('nav.signIn', 'Sign In')}
            </Button>
          </a>
        </DialogContent>
      </Dialog>

      {/* Your Position */}
      {showYourPosition && (
        <div className="space-y-1" data-testid="section-your-position">
          <p className="text-xs font-medium text-muted-foreground/60 uppercase tracking-wider px-1">
            {t('community.yourPosition', 'Your Position')}
          </p>
          <div className="space-y-0.5">
            {myRank.above && (
              <div className="flex items-center gap-3 px-3 py-2 rounded-xl opacity-45">
                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums flex-shrink-0">{myRank.rank - 1}</span>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">{myRank.above.displayName.charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground/70 truncate">{myRank.above.displayName}</p>
                </div>
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.above.totalScriptureTime, t)}</p>
              </div>
            )}

            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary/10 border" style={(() => { const s = getTitleStyle(myRank.entry.currentTitle || 'Seeker'); return { borderColor: s.borderColor, boxShadow: s.boxShadow }; })()} data-testid="row-my-rank">
              <span className="w-6 text-center text-sm font-bold text-primary tabular-nums flex-shrink-0">{myRank.rank}</span>
              <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {myRank.entry.profileImageUrl ? (
                  <img src={myRank.entry.profileImageUrl} alt={myRank.entry.displayName} className="w-full h-full object-cover" />
                ) : (
                  <span className="text-xs font-bold text-primary">{myRank.entry.displayName.charAt(0).toUpperCase()}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-primary truncate">{myRank.entry.displayName}</p>
                {(() => {
                  const tName = myRank.entry.currentTitle || 'Seeker';
                  const info = getTitleInfo(tName);
                  const tTitle = t(getTitleI18nKey(tName), tName);
                  return (
                    <p className="text-[10px] text-primary/60">{tTitle} · {t('titles.stage', 'Stage')} {myRank.entry.currentStage ?? 1}</p>
                  );
                })()}
              </div>
              <p className="text-sm font-semibold text-primary tabular-nums flex-shrink-0">{formatTime(myRank.entry.totalScriptureTime, t)}</p>
            </div>

            {myRank.below && (
              <div className="flex items-center gap-3 px-3 py-2 rounded-xl opacity-45">
                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums flex-shrink-0">{myRank.rank + 1}</span>
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">{myRank.below.displayName.charAt(0).toUpperCase()}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground/70 truncate">{myRank.below.displayName}</p>
                </div>
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.below.totalScriptureTime, t)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
