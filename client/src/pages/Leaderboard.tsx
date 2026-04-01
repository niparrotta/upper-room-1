import { useRef, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { useLocation, Link } from "wouter";
import { getLoginUrl } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import { useLiveStats, userTz } from "@/hooks/use-live-stats";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Trophy, User, Loader2, Crown, Globe, Users, Clock, Radio, UserPlus, Flame, Building2, ChevronRight } from "lucide-react";
import type { TimedLeaderboardResponse, LeaderboardEntry, GlobalListenerStats } from "@shared/schema";
import { getTitleInfo, getTitleI18nKey, getTitleStyle } from "@/lib/badges";
import { StageAvatar } from "@/components/StageAvatar";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import "leaflet.markercluster/dist/MarkerCluster.css";

type LeaderboardRange = 'today' | 'week' | 'month' | 'year';

const RANGE_LABELS: Record<LeaderboardRange, string> = {
  today: 'Today',
  week: 'This Week',
  month: 'This Month',
  year: 'This Year',
};



function formatHours(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 3600))}h`;
}

function formatTime(seconds: number, _range?: LeaderboardRange): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(1, minutes)}m`;
}

function GlobalPresenceMap({
  locations,
  totalMembers,
  walkingToday,
  countries,
}: {
  locations: GlobalListenerStats["listenerLocations"];
  totalMembers: number;
  walkingToday: number;
  countries: number;
}) {
  const { t: rawT } = useTranslation();
  const t = (key: string, fallback?: string): string => rawT(key, { defaultValue: fallback ?? '' }) as string;
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 120);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current, {
      center: [18, 10],
      zoom: 1.5,
      minZoom: 1,
      maxZoom: 8,
      zoomSnap: 0,
      zoomDelta: 0.5,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: false,
      dragging: true,
      doubleClickZoom: true,
      boxZoom: false,
      keyboard: false,
      touchZoom: true,
      worldCopyJump: false,
    });
    L.tileLayer(
      "https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png",
      { attribution: "", opacity: 0.38 }
    ).addTo(map);
    mapInstance.current = map;
    return () => {
      map.remove();
      mapInstance.current = null;
      clusterGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstance.current;
    if (!map) return;

    if (clusterGroupRef.current) {
      map.removeLayer(clusterGroupRef.current);
      clusterGroupRef.current = null;
    }

    const valid = locations.filter((loc) => {
      const lat = parseFloat(loc.lat);
      const lng = parseFloat(loc.lng);
      return !isNaN(lat) && !isNaN(lng) && !(lat === 0 && lng === 0);
    });

    if (valid.length === 0) return;

    const maxCount = Math.max(1, ...valid.map(l => l.count));

    // Cluster icon: a pure glow dot scaled by density — no numbers ever shown.
    const clusterGroup = L.markerClusterGroup({
      maxClusterRadius: 50,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      animate: true,
      animateAddingMarkers: false,
      removeOutsideVisibleBounds: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount();
        // Scale dot and glow with cluster size, capped at ~15 for max intensity.
        const density = Math.min(1, (count - 1) / 14);
        const dotSize = 7 + Math.round(density * 7);
        const outerSize = dotSize + 24;
        const glowNear = 5 + Math.round(density * 8);
        const glowFar = glowNear * 2;
        const alphaNear = (0.45 + density * 0.40).toFixed(2);
        const alphaFar = (0.18 + density * 0.20).toFixed(2);
        return L.divIcon({
          html: `<div style="width:${outerSize}px;height:${outerSize}px;display:flex;align-items:center;justify-content:center;">
            <div style="
              width:${dotSize}px;height:${dotSize}px;
              border-radius:50%;
              background:radial-gradient(circle at 36% 30%, rgba(255,252,220,1) 0%, rgba(218,175,90,1) 48%, rgba(155,108,30,0.88) 100%);
              box-shadow:0 0 ${glowNear}px ${Math.round(glowNear/2)}px rgba(218,175,90,${alphaNear}),0 0 ${glowFar}px ${glowNear}px rgba(218,175,90,${alphaFar});
              animation:presence-pulse 3.2s ease-in-out infinite;
            "></div>
          </div>`,
          className: "",
          iconSize: [outerSize, outerSize],
          iconAnchor: [Math.round(outerSize / 2), Math.round(outerSize / 2)],
        });
      },
    });

    // Individual location markers: soft glow dots with staggered pulse animation.
    valid.forEach((loc, i) => {
      const density = Math.min(1, loc.count / maxCount);
      const dotSize = 5 + Math.round(density * 4);
      const outerSize = dotSize + 20;
      const glowNear = 4 + Math.round(density * 6);
      const glowFar = glowNear * 2;
      const alphaNear = (0.38 + density * 0.38).toFixed(2);
      const alphaFar = (0.14 + density * 0.18).toFixed(2);
      // Stagger each dot's pulse phase so they don't all breathe in sync.
      const delay = ((i * 0.43) % 3.5).toFixed(2);
      const icon = L.divIcon({
        className: "",
        html: `<div style="width:${outerSize}px;height:${outerSize}px;display:flex;align-items:center;justify-content:center;">
          <div style="
            width:${dotSize}px;height:${dotSize}px;
            border-radius:50%;
            background:radial-gradient(circle at 36% 30%, rgba(255,252,220,1) 0%, rgba(218,175,90,1) 48%, rgba(155,108,30,0.88) 100%);
            box-shadow:0 0 ${glowNear}px ${Math.round(glowNear/2)}px rgba(218,175,90,${alphaNear}),0 0 ${glowFar}px ${glowNear}px rgba(218,175,90,${alphaFar});
            animation:presence-pulse 3.5s ease-in-out infinite;
            animation-delay:${delay}s;
          "></div>
        </div>`,
        iconSize: [outerSize, outerSize],
        iconAnchor: [Math.round(outerSize / 2), Math.round(outerSize / 2)],
      });
      clusterGroup.addLayer(
        L.marker([parseFloat(loc.lat), parseFloat(loc.lng)], { icon })
      );
    });

    map.addLayer(clusterGroup);
    clusterGroupRef.current = clusterGroup;
  }, [locations]);

  const resetView = () => {
    mapInstance.current?.setView([18, 10], 1.5, { animate: true });
  };

  return (
    <>
      <style>{`
        @keyframes presence-pulse {
          0%, 100% { transform: scale(1);    opacity: 1;    }
          50%       { transform: scale(1.22); opacity: 0.68; }
        }

        .leaflet-container { background: transparent !important; }
        .leaflet-tile-pane { filter: brightness(0.60) contrast(1.05) saturate(0.25); }
        .leaflet-marker-icon { background: transparent !important; border: none !important; }
        .marker-cluster { background: transparent !important; }
        .marker-cluster div { background: transparent !important; }

        .map-reset-btn {
          position: absolute;
          bottom: 10px;
          right: 10px;
          z-index: 450;
          background: hsl(220 28% 10% / 0.88);
          border: 1px solid hsl(45 50% 48% / 0.4);
          color: hsl(45 60% 66% / 0.85);
          border-radius: 8px;
          padding: 5px 9px;
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.04em;
          cursor: pointer;
          backdrop-filter: blur(6px);
          transition: background 0.15s, border-color 0.15s;
        }
        .map-reset-btn:hover {
          background: hsl(220 28% 13% / 0.92);
          border-color: hsl(45 55% 55% / 0.6);
        }
      `}</style>

      <div
        className="relative w-full overflow-hidden rounded-2xl"
        style={{
          opacity: mounted ? 1 : 0,
          transform: mounted ? "translateY(0)" : "translateY(8px)",
          transition: "opacity 0.7s ease, transform 0.7s ease",
          background: `linear-gradient(160deg, hsl(220 30% 9% / 0.97) 0%, hsl(220 24% 7% / 0.99) 100%)`,
          boxShadow: "inset 0 0 60px 0 hsl(220 30% 5% / 0.7)",
        }}
      >
        {/* Heading */}
        <div className="relative z-20 px-5 pt-5 pb-3 text-center">
          <p
            className="text-xs font-medium tracking-widest uppercase mb-2"
            style={{ color: "hsl(45 55% 58% / 0.55)", letterSpacing: "0.20em" }}
          >
            {t('community.globalCommunity', 'Global Community')}
          </p>
          <p
            className="font-display font-bold leading-none"
            style={{ fontSize: "2.6rem", color: "hsl(45 70% 72% / 0.9)", textShadow: "0 0 32px hsl(45 80% 55% / 0.22)" }}
            data-testid="text-total-members-map"
          >
            {totalMembers}
          </p>
          <p
            className="text-xs mt-1"
            style={{ color: "hsl(45 50% 58% / 0.55)" }}
          >
            {t('community.inWord', 'in the Word')}
          </p>
          {countries > 1 && (
            <p
              className="text-xs mt-1"
              style={{ color: "hsl(220 15% 48% / 0.48)" }}
              data-testid="text-countries-count"
            >
              {countries} {countries === 1 ? t('community.country', 'country') : t('community.countries', 'countries')}
            </p>
          )}
        </div>

        {/* Map */}
        <div className="relative" style={{ height: "clamp(240px, 52vw, 340px)" }}>
          <div
            ref={mapRef}
            className="w-full h-full"
            data-testid="map-listeners"
          />
          {/* Edge gradient masks */}
          <div className="absolute inset-0 z-10 pointer-events-none" style={{
            background: `
              linear-gradient(to bottom, hsl(220 30% 9% / 0.97) 0%, transparent 20%, transparent 72%, hsl(220 24% 7% / 0.98) 100%),
              linear-gradient(to right,  hsl(220 30% 9% / 0.92) 0%, transparent 14%, transparent 86%, hsl(220 24% 7% / 0.92) 100%)
            `,
          }} />
          {/* Reset view button */}
          <button
            onClick={resetView}
            className="map-reset-btn"
            data-testid="button-map-reset"
            aria-label={t('community.world', 'World')}
          >
            {t('community.world', 'World')}
          </button>
        </div>

        {/* Footer: living presence text */}
        {walkingToday > 0 && (
          <div
            className="relative z-20 flex items-center justify-center gap-2 px-5 py-3"
            style={{ borderTop: "1px solid hsl(220 22% 16% / 0.55)" }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full flex-shrink-0"
              style={{
                background: "hsl(45 70% 60% / 0.75)",
                boxShadow: "0 0 5px 2px hsl(45 70% 55% / 0.35)",
                animation: "presence-pulse 3.5s ease-in-out infinite",
              }}
            />
            <span
              className="text-sm"
              style={{ color: "hsl(45 55% 65% / 0.75)" }}
              data-testid="text-walking-today"
            >
              <span className="font-semibold tabular-nums">{walkingToday}</span>
              {" "}
              <span style={{ color: "hsl(220 15% 50% / 0.60)" }}>
                {t('community.walkingInWordNow', 'walking in the Word right now')}
              </span>
            </span>
          </div>
        )}
      </div>
    </>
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
  range = 'today',
}: {
  entry: LeaderboardEntry;
  index: number;
  rank?: number;
  onClick?: () => void;
  highlight?: boolean;
  range?: LeaderboardRange;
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

        <StageAvatar
          src={entry.isAnonymous ? null : entry.profileImageUrl}
          name={entry.isAnonymous ? '?' : entry.displayName}
          title={entry.currentTitle || 'Seeker'}
          size="md"
        />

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

        <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
          <p className="font-semibold text-sm text-primary tabular-nums" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, range)}
          </p>
          {(entry.currentStreak ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-orange-400/80 tabular-nums" title="Current Path" aria-label="Current Path" data-testid={`text-leaderboard-streak-${index}`}>
              <Flame className="w-2.5 h-2.5" />
              {entry.currentStreak}
            </span>
          )}
        </div>
        {isClickable && (
          <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3 text-muted-foreground/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
        )}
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

      <StageAvatar
        src={entry.isAnonymous ? null : entry.profileImageUrl}
        name={entry.isAnonymous ? '?' : entry.displayName}
        title={entry.currentTitle || 'Seeker'}
        size="sm"
      />

      <div className="flex-1 min-w-0">
        <p className="font-medium text-xs text-foreground/85 truncate leading-tight" data-testid={`text-leaderboard-name-${index}`}>
          {entry.displayName}
        </p>
        {(() => {
          const titleName = entry.currentTitle || 'Seeker';
          const tTitle = t(getTitleI18nKey(titleName), titleName);
          return (
            <p className="text-[10px] mt-0.5 text-muted-foreground/50" data-testid={`text-leaderboard-title-${index}`}>
              {tTitle} · {t('titles.stage', 'Stage')} {entry.currentStage ?? 1}
            </p>
          );
        })()}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <div className="flex flex-col items-end gap-0.5">
          <p className="text-xs text-foreground/65 tabular-nums font-medium" data-testid={`text-leaderboard-time-${index}`}>
            {formatTime(entry.totalScriptureTime, range)}
          </p>
          {(entry.currentStreak ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-[10px] text-orange-400/70 tabular-nums" title="Current Path" aria-label="Current Path" data-testid={`text-leaderboard-streak-${index}`}>
              <Flame className="w-2.5 h-2.5" />
              {entry.currentStreak}
            </span>
          )}
        </div>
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
  const [range, setRange] = useState<LeaderboardRange>('today');

  const { data: leaderboard, isLoading } = useQuery<TimedLeaderboardResponse>({
    queryKey: ["/api/leaderboard", range, userTz],
    queryFn: () => fetch(`/api/leaderboard?range=${range}&tz=${encodeURIComponent(userTz)}`).then(r => r.json()),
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
  const myRank = leaderboard?.myRank ?? null;
  const showYourPosition = isAuthenticated && myRank !== null && myRank.rank > 10;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      {/* Header */}
      <div className="space-y-3 pb-1">
        <div className="space-y-1">
          <h1 className="text-2xl font-display font-semibold text-foreground" data-testid="text-community-title">
            {t('community.title', 'Community')}
          </h1>
        </div>
        {/* Range segmented control */}
        <div
          className="flex rounded-xl p-0.5 gap-0.5"
          style={{ background: 'hsl(220 25% 12% / 0.7)', border: '1px solid hsl(220 20% 22% / 0.5)' }}
          data-testid="segmented-range"
        >
          {(Object.keys(RANGE_LABELS) as LeaderboardRange[]).map(r => (
            <button
              key={r}
              data-testid={`btn-range-${r}`}
              onClick={() => setRange(r)}
              className="flex-1 text-[11px] font-semibold py-1.5 rounded-lg transition-all duration-150"
              style={range === r ? {
                background: 'hsl(var(--primary) / 0.18)',
                color: 'hsl(var(--primary))',
                boxShadow: '0 0 8px hsl(var(--primary) / 0.18)',
                border: '1px solid hsl(var(--primary) / 0.28)',
              } : {
                color: 'hsl(var(--muted-foreground) / 0.6)',
                border: '1px solid transparent',
              }}
            >
              {t(`community.range${r.charAt(0).toUpperCase() + r.slice(1)}`, RANGE_LABELS[r])}
            </button>
          ))}
        </div>
      </div>

      {/* Community scale banner — total members + daily activity */}
      {globalStats && (
        <div
          className="px-4 py-3 rounded-xl space-y-2"
          style={{
            background: 'hsl(45 70% 55% / 0.06)',
            border: '1px solid hsl(45 60% 55% / 0.15)',
          }}
          data-testid="banner-community-scale"
        >
          {/* Total global members */}
          <div className="flex items-baseline gap-2">
            <span
              className="font-display font-bold tabular-nums"
              style={{ fontSize: '1.45rem', color: 'hsl(45 70% 72% / 0.95)', textShadow: '0 0 22px hsl(45 80% 55% / 0.30)', lineHeight: 1 }}
              data-testid="text-total-members-banner"
            >
              {globalStats.totalMembers || 0}
            </span>
            <span className="text-sm font-medium" style={{ color: 'hsl(45 55% 65% / 0.80)' }}>
              {t('community.inWord', 'in the Word')}
            </span>
          </div>

          {/* Daily activity */}
          <div className="flex items-center gap-2" style={{ borderTop: '1px solid hsl(45 40% 40% / 0.12)', paddingTop: '0.45rem' }}>
            <span
              className="font-semibold tabular-nums text-sm"
              style={{ color: 'hsl(45 60% 60% / 0.72)' }}
              data-testid="text-walking-today-header"
            >
              {globalStats.listenersToday || 0}
            </span>
            <span className="text-xs" style={{ color: 'hsl(220 15% 52% / 0.60)' }}>
              {t('community.walkingToday', 'walking today')}
            </span>
            {(globalStats.listeningNow || 0) > 0 && (
              <span className="ml-auto flex items-center gap-1.5 text-xs" style={{ color: 'hsl(45 55% 58% / 0.55)' }}>
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400/60 animate-pulse inline-block" />
                {globalStats.listeningNow} {t('community.now', 'now')}
              </span>
            )}
          </div>
        </div>
      )}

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
                  range={range}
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
                  range={range}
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
                <div className="text-center" data-testid="stat-walking-today">
                  <Users className="w-3 h-3 text-muted-foreground/50 mx-auto mb-1" />
                  <p className="text-sm font-display font-semibold text-foreground/70 leading-tight">{globalStats.listenersToday || 0}</p>
                  <p className="text-[10px] text-muted-foreground/50 leading-tight mt-0.5">{t('community.listenersToday', 'Walking today')}</p>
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

      {/* Global Presence */}
      {globalStats && ((globalStats.listenerLocations?.length ?? 0) > 0 || (globalStats.totalMembers || 0) > 0) && (
        <GlobalPresenceMap
          locations={globalStats.listenerLocations ?? []}
          totalMembers={globalStats.totalMembers || 0}
          walkingToday={globalStats.listenersToday || 0}
          countries={globalStats.countriesCount || 0}
        />
      )}

      {/* Institutions discovery link */}
      <Link href="/institutions">
        <div
          className="flex items-center gap-4 px-4 py-3.5 rounded-2xl cursor-pointer transition-all active:scale-[0.98] group"
          style={{
            background: 'linear-gradient(135deg, hsl(220 28% 12% / 0.95) 0%, hsl(220 22% 10% / 0.98) 100%)',
            border: '1px solid hsl(45 40% 40% / 0.18)',
          }}
          data-testid="link-institutions-discovery"
        >
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'hsl(45 55% 40% / 0.15)', border: '1px solid hsl(45 50% 40% / 0.2)' }}>
            <Building2 className="w-5 h-5" style={{ color: 'hsl(45 65% 60%)' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">{t('community.institutions', 'Institutions')}</p>
            <p className="text-[11px] mt-0.5" style={{ color: 'hsl(var(--muted-foreground) / 0.55)' }}>
              {t('community.institutionsDesc', 'Churches, schools, ministries & groups')}
            </p>
          </div>
          <ChevronRight className="w-4 h-4 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" style={{ color: 'hsl(var(--muted-foreground) / 0.35)' }} />
        </div>
      </Link>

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
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.above.totalScriptureTime, range)}</p>
              </div>
            )}

            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-primary/10 border" style={(() => { const s = getTitleStyle(myRank.entry.currentTitle || 'Seeker'); return { borderColor: s.borderColor, boxShadow: s.boxShadow }; })()} data-testid="row-my-rank">
              <span className="w-6 text-center text-sm font-bold text-primary tabular-nums flex-shrink-0">{myRank.rank}</span>
              <StageAvatar
                src={myRank.entry.profileImageUrl}
                name={myRank.entry.displayName}
                title={myRank.entry.currentTitle || 'Seeker'}
                size="sm"
              />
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
              <p className="text-sm font-semibold text-primary tabular-nums flex-shrink-0">{formatTime(myRank.entry.totalScriptureTime, range)}</p>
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
                <p className="text-xs text-foreground/50 tabular-nums flex-shrink-0">{formatTime(myRank.below.totalScriptureTime, range)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
