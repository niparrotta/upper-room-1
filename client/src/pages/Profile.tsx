import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { LogOut, Settings, Shield, Loader2, Pencil, Camera, X, Check, Trash2, ChevronDown, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link, useLocation } from "wouter";
import type { UserJourney, Profile, AchievementsResponse } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";
import { getTitleInfo, getTitleI18nKey, getTitleStyle, TITLE_ORDER } from "@/lib/badges";
import { useToast } from "@/hooks/use-toast";
import { StageAvatar } from "@/components/StageAvatar";



function formatTimeInWord(seconds: number): string {
  if (seconds <= 0) return '0m';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${Math.max(1, minutes)}m`;
}

export default function Profile() {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData } = useCurrentUser();
  const { data: progress } = useProgress();
  const [editOpen, setEditOpen] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);
  const handleEnterInnerRoom = () => {
    setTimeout(() => navigate('/inner-room'), 100);
  };

  const { data: journey, isLoading: journeyLoading } = useQuery<UserJourney>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profiles/me'],
    enabled: isAuthenticated,
  });

  const { data: achievements, isLoading: achievementsLoading } = useQuery<AchievementsResponse>({
    queryKey: ['/api/achievements'],
    enabled: isAuthenticated,
  });


  const bibleCompletions = journey?.bibleCompletions || 0;
  const journeyScore     = journey?.journeyScore || 0;
  const activeDays       = journey?.journeyDaysCompleted || 0;
  const currentStreak    = journey?.currentStreak || 0;
  const bestStreak       = journey?.longestStreak || 0;

  const totalSeconds = (journey as any)?.totalScriptureTime ?? progress?.totalScriptureTime ?? 0;
  const totalHours   = Math.floor(totalSeconds / 3600);

  const encouragementsSent     = (journey as any)?.encouragementsSent     ?? 0;
  const encouragementsReceived = (journey as any)?.encouragementsReceived  ?? 0;
  const acceptedFriendsCount   = (journey as any)?.acceptedFriendsCount    ?? 0;
  const booksCompletedCycle    = (journey as any)?.booksCompletedCurrentCycle ?? 0;

  const faithfulCtx: FaithfulServantContext = {
    bibleCompletions,
    totalHoursInWord: totalHours,
    activeDays,
    longestStreak: bestStreak,
  };
  const levelInfo = getLevelProgress(journeyScore, faithfulCtx);

  const displayName = profile?.displayName || profile?.username || (user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '') || t('profile.member', 'Member');
  const avatarSrc   = profile?.profileImageUrl || (user as any)?.profileImageUrl || null;

  const username    = profile?.username || null;
  const bio         = profile?.bio || null;

  const titleStyle = getTitleStyle(achievements?.currentTitle || 'Seeker');

  return (
    <div className="max-w-2xl mx-auto pb-32 relative">
      <style>{`
        @keyframes profileGlowDrift {
          0%   { opacity: 0.55; transform: scale(1); }
          100% { opacity: 1;    transform: scale(1.06); }
        }
        @keyframes innerRoomBreath {
          0%   { box-shadow: 0 0 22px rgba(212,175,55,0.13), 0 0 8px rgba(212,175,55,0.07); border-color: rgba(212,175,55,0.30); }
          50%  { box-shadow: 0 0 52px rgba(212,175,55,0.28), 0 0 20px rgba(212,175,55,0.16); border-color: rgba(212,175,55,0.58); }
          100% { box-shadow: 0 0 22px rgba(212,175,55,0.13), 0 0 8px rgba(212,175,55,0.07); border-color: rgba(212,175,55,0.30); }
        }
        @keyframes innerRoomShimmer {
          0%   { opacity: 0.35; }
          50%  { opacity: 0.65; }
          100% { opacity: 0.35; }
        }
        @keyframes innerRoomSweep {
          0%   { transform: translateX(-130%) skewX(-18deg); opacity: 0; }
          15%  { opacity: 1; }
          85%  { opacity: 1; }
          100% { transform: translateX(230%) skewX(-18deg); opacity: 0; }
        }
        .inner-room-btn {
          animation: innerRoomBreath 3.5s ease-in-out infinite;
          transition: transform 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease;
        }
        .inner-room-btn:hover {
          transform: scale(1.02);
          box-shadow: 0 0 64px rgba(212,175,55,0.38), 0 0 26px rgba(212,175,55,0.22) !important;
          border-color: rgba(212,175,55,0.60) !important;
          animation-play-state: paused;
        }
        .inner-room-btn:active {
          transform: scale(0.970);
          box-shadow: 0 0 12px rgba(212,175,55,0.10), 0 0 4px rgba(212,175,55,0.06) !important;
          border-color: rgba(212,175,55,0.35) !important;
          animation-play-state: paused;
        }
        .inner-room-shimmer {
          animation: innerRoomShimmer 7s ease-in-out infinite;
        }
        .inner-room-sweep {
          animation: none;
        }
        .inner-room-btn:hover .inner-room-sweep {
          animation: innerRoomSweep 2.8s ease-in-out infinite;
        }
      `}</style>
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: 'radial-gradient(ellipse at 20% 10%, rgba(212,175,55,0.05) 0%, transparent 55%), radial-gradient(ellipse at 80% 90%, rgba(100,140,255,0.03) 0%, transparent 55%)',
          animation: 'profileGlowDrift 16s ease-in-out infinite alternate',
        }}
      />

      {/* ── Guest CTA banner ──────────────────────────────────────────────── */}
      {!isAuthenticated && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl px-4 py-3 mb-4"
          style={{ background: 'hsl(var(--primary) / 0.08)', border: '1px solid hsl(var(--primary) / 0.18)' }}
          data-testid="banner-guest-profile"
        >
          <p className="text-sm text-foreground/75">
            {t('profile.guestCta', 'Sign in to track your journey')}
          </p>
          <a href={getLoginUrl()}>
            <Button size="sm" className="text-xs px-3 h-7" data-testid="button-signin-profile">
              {t('nav.signIn', 'Sign In')}
            </Button>
          </a>
        </div>
      )}

      {/* ── Identity card ─────────────────────────────────────────────────── */}
      <Card className="bg-card/70 backdrop-blur-sm overflow-hidden" style={{ borderColor: titleStyle.borderColor, boxShadow: `${titleStyle.boxShadow ? titleStyle.boxShadow + ', ' : ''}inset 0 1px 0 rgba(255,255,255,0.05)` }}>
        <CardContent className="pt-5 pb-5 px-5">

          <div className="flex items-start gap-3">
            <StageAvatar src={avatarSrc} name={displayName} title={achievements?.currentTitle || 'Seeker'} size="xl" />
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-xl font-display font-bold text-foreground leading-tight" data-testid="text-display-name">
                {displayName}
              </p>

              {achievementsLoading ? (
                <div className="h-4 w-20 rounded bg-muted/25 mt-1.5 animate-pulse" />
              ) : achievements ? (
                <p
                  className="text-sm font-semibold mt-1 leading-tight"
                  style={{ color: 'hsl(var(--primary) / 0.78)' }}
                  data-testid="text-user-title"
                >
                  {t(getTitleI18nKey(achievements.currentTitle), achievements.currentTitle)}
                  {bibleCompletions > 0 && (
                    <span className="ml-2 text-[10px] font-normal text-primary/50">
                      {bibleCompletions}x
                    </span>
                  )}
                </p>
              ) : null}

              {username && (
                <p className="text-xs text-muted-foreground/45 mt-0.5" data-testid="text-username">@{username}</p>
              )}

              {bio && (
                <div className="mt-2" data-testid="text-bio">
                  <p className={`text-xs text-foreground/50 leading-relaxed${bio.length > 80 && !bioExpanded ? ' line-clamp-2' : ''}`}>
                    {bio}
                  </p>
                  {bio.length > 80 && (
                    <button
                      onClick={() => setBioExpanded(v => !v)}
                      className="text-[11px] text-primary/55 hover:text-primary mt-0.5 transition-colors"
                      data-testid="button-bio-toggle"
                    >
                      {bioExpanded ? t('common.showLess', 'Show less') : t('common.readMore', 'Read more')}
                    </button>
                  )}
                </div>
              )}

            </div>
            {isAuthenticated && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setEditOpen(true)}
                className="flex-shrink-0 text-muted-foreground hover:text-foreground -mt-0.5"
                data-testid="button-edit-profile"
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>

          {/* Title progression track */}
          {!achievementsLoading && achievements && (() => {
            const titleInfo = getTitleInfo(achievements.currentTitle);
            const NODE_W   = 34;
            const GAP      = 10;
            const UNIT     = NODE_W + GAP;
            const N        = TITLE_ORDER.length;
            const lineLeft = NODE_W / 2;
            const lineRight = NODE_W / 2 + (N - 1) * UNIT;
            const lineWidth = lineRight - lineLeft;
            const curCenterX = NODE_W / 2 + titleInfo.index * UNIT;
            const brightPct  = lineWidth > 0
              ? +((curCenterX - lineLeft) / lineWidth * 100).toFixed(2)
              : 0;
            const gradientLine = brightPct <= 0
              ? 'hsl(var(--muted-foreground) / 0.10)'
              : brightPct >= 100
              ? 'hsl(var(--primary) / 0.38)'
              : `linear-gradient(to right, hsl(var(--primary) / 0.38) 0%, hsl(var(--primary) / 0.38) ${brightPct}%, hsl(var(--muted-foreground) / 0.10) ${brightPct}%, hsl(var(--muted-foreground) / 0.10) 100%)`;

            return (
              <div className="mt-5 pt-4 border-t" style={{ borderColor: 'rgba(255,255,255,0.06)' }}>
                <p className="text-center mb-3" style={{ fontSize: '9.5px', fontWeight: 600, letterSpacing: '0.20em', textTransform: 'uppercase', color: 'hsl(var(--muted-foreground) / 0.55)' }}>
                  {t('profile.yourJourney', 'Your Journey')}
                </p>
                <div style={{ overflowX: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', paddingTop: '24px', marginTop: '-24px' } as React.CSSProperties} data-testid="your-path-row">
                  <div style={{ position: 'relative', display: 'inline-flex', gap: `${GAP}px`, alignItems: 'flex-start' }}>
                    <div style={{ position: 'absolute', top: '9px', left: `${lineLeft}px`, width: `${lineWidth}px`, height: '1px', background: gradientLine, pointerEvents: 'none' }} />
                    {brightPct > 2 && (
                      <div style={{ position: 'absolute', top: '5px', left: `${lineLeft}px`, width: `${curCenterX - lineLeft}px`, height: '9px', background: 'linear-gradient(to right, transparent 0%, hsl(var(--primary) / 0.12) 50%, hsl(var(--primary) / 0.07) 100%)', filter: 'blur(3px)', pointerEvents: 'none', borderRadius: '4px' }} />
                    )}
                    {TITLE_ORDER.map((tKey, idx) => {
                      const isCurrent = idx === titleInfo.index;
                      const isPast    = idx < titleInfo.index;
                      return (
                        <div key={tKey} className="flex flex-col items-center flex-shrink-0" style={{ width: `${NODE_W}px` }}>
                          <div style={{ height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                            {isCurrent ? (
                              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <div style={{ position: 'absolute', width: '28px', height: '28px', borderRadius: '50%', background: 'rgba(212,175,55,0.18)', filter: 'blur(5px)' }} />
                                <div style={{ position: 'relative', width: '9px', height: '9px', borderRadius: '50%', background: '#D4AF37', boxShadow: '0 0 10px rgba(212,175,55,0.6)' }} />
                              </div>
                            ) : isPast ? (
                              <Check style={{ width: '9px', height: '9px', color: '#D4AF37', opacity: 0.75, strokeWidth: 3 }} />
                            ) : (
                              <div style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'hsl(var(--muted-foreground) / 0.22)' }} />
                            )}
                          </div>
                          <span style={{ display: 'block', fontSize: '8px', textAlign: 'center', marginTop: '3px', lineHeight: 1.2, fontWeight: isCurrent ? 600 : 400, color: isCurrent ? '#D4AF37' : isPast ? 'rgba(212,175,55,0.75)' : 'hsl(var(--muted-foreground) / 0.40)' }}>
                            {t(getTitleI18nKey(tKey), tKey)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <p style={{ textAlign: 'center', marginTop: '10px', fontFamily: 'var(--font-serif)', fontStyle: 'italic', fontSize: '11.5px', color: 'hsl(var(--primary) / 0.52)', letterSpacing: '0.01em' }}>
                  {t('profile.walkingAs', { role: t(getTitleI18nKey(achievements.currentTitle), achievements.currentTitle), defaultValue: 'You are walking as a {{role}}' })}
                </p>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* ── INNER ROOM sacred entry — primary action below profile card ─────── */}
      {isAuthenticated && (
        <div className="mt-8 mb-8">
            <button
              onClick={handleEnterInnerRoom}
              className="inner-room-btn w-full relative overflow-hidden flex flex-col items-center justify-center py-5 px-6"
              style={{
                borderRadius: '100px',
                background: 'radial-gradient(ellipse at 50% 38%, rgba(30,18,4,0.70) 0%, rgba(4,2,0,0.88) 72%)',
                border: '1px solid rgba(212,175,55,0.30)',
              }}
              data-testid="button-enter-inner-room"
            >
              {/* Subtle star shimmer layer */}
              <div
                className="inner-room-shimmer pointer-events-none absolute inset-0"
                style={{
                  borderRadius: 'inherit',
                  backgroundImage: [
                    'radial-gradient(1px 1px at 18% 30%, rgba(212,175,55,0.55) 0%, transparent 100%)',
                    'radial-gradient(1px 1px at 72% 20%, rgba(255,255,255,0.30) 0%, transparent 100%)',
                    'radial-gradient(1px 1px at 42% 68%, rgba(212,175,55,0.40) 0%, transparent 100%)',
                    'radial-gradient(1px 1px at 88% 55%, rgba(255,255,255,0.22) 0%, transparent 100%)',
                    'radial-gradient(1px 1px at 28% 82%, rgba(212,175,55,0.30) 0%, transparent 100%)',
                    'radial-gradient(1.5px 1.5px at 60% 40%, rgba(212,175,55,0.50) 0%, transparent 100%)',
                  ].join(', '),
                }}
              />

              {/* Radial center glow */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  borderRadius: 'inherit',
                  background: 'radial-gradient(ellipse at 50% 46%, rgba(212,175,55,0.16) 0%, transparent 60%)',
                }}
              />

              {/* Hover light-sweep shimmer */}
              <div
                className="inner-room-sweep pointer-events-none absolute inset-y-0"
                style={{
                  left: '-40%',
                  width: '40%',
                  background: 'linear-gradient(90deg, transparent 0%, rgba(212,175,55,0.10) 50%, transparent 100%)',
                  borderRadius: 'inherit',
                }}
              />

              {/* Inner text glow — sits directly behind the text */}
              <div
                className="pointer-events-none absolute"
                style={{
                  left: '50%',
                  top: '50%',
                  transform: 'translate(-50%, -50%)',
                  width: '60%',
                  height: '70%',
                  background: 'radial-gradient(ellipse at 50% 50%, rgba(212,175,55,0.16) 0%, transparent 75%)',
                  filter: 'blur(8px)',
                }}
              />

              {/* Text content */}
              <p
                className="relative text-[15px] font-bold"
                style={{
                  color: 'rgba(222,188,68,1.0)',
                  letterSpacing: '0.28em',
                  textShadow: '0 0 24px rgba(212,175,55,0.65)',
                }}
              >
                {t('profile.enterInnerRoom')}
              </p>
              <p
                className="relative text-[11.5px] mt-1.5"
                style={{
                  color: 'rgba(255,255,255,0.42)',
                  letterSpacing: '0.12em',
                  fontFamily: 'var(--font-serif)',
                  fontStyle: 'italic',
                }}
              >
                {t('profile.beStillAndKnow')}
              </p>
            </button>
        </div>
      )}

      {/* ── MY WALK stats ─────────────────────────────────────────────────────── */}
      <div className="mt-2 space-y-3">
        <p
          className="text-[9.5px] font-semibold uppercase tracking-[0.20em]"
          style={{ color: 'rgba(255,255,255,0.22)' }}
        >
          {t('profile.tabMyWalk', 'My Walk')}
        </p>

        {/* Stats 2x2 grid */}
        {journeyLoading ? (
          <div className="grid grid-cols-2 gap-3">
            {[0,1,2,3].map(i => (
              <div key={i} className="h-[80px] rounded-xl bg-muted/15 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3" data-testid="stats-grid">
            <div
              className="rounded-xl px-4 py-4"
              style={{ background: 'rgba(255,168,80,0.05)', border: '1px solid rgba(255,168,80,0.11)' }}
              data-testid="stat-current-streak"
            >
              <p className="text-[30px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(255,168,80,1.0)' }}>{currentStreak}</p>
              <p className="text-[11px] mt-1 font-semibold" style={{ color: 'rgba(255,255,255,0.50)' }}>{t('profile.currentStreak', 'Current Path')}</p>
              <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>{t('profile.currentPathHelper', 'Consecutive days')}</p>
            </div>

            <div
              className="rounded-xl px-4 py-4"
              style={{ background: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.12)' }}
              data-testid="stat-time-in-word"
            >
              <p className="text-[30px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(212,175,55,1.0)' }}>{formatTimeInWord(totalSeconds)}</p>
              <p className="text-[11px] mt-1 font-semibold" style={{ color: 'rgba(255,255,255,0.50)' }}>{t('profile.timeWithGod', 'Time in the Word')}</p>
              <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>{t('profile.timeHelper', 'Lifetime listening')}</p>
            </div>

            <div
              className="rounded-xl px-4 py-4"
              style={{ background: 'rgba(140,180,255,0.05)', border: '1px solid rgba(140,180,255,0.11)' }}
              data-testid="stat-active-days"
            >
              <p className="text-[30px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(140,180,255,1.0)' }}>{activeDays}</p>
              <p className="text-[11px] mt-1 font-semibold" style={{ color: 'rgba(255,255,255,0.50)' }}>{t('profile.activeDays', 'Days Active')}</p>
              <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>{t('profile.activeDaysHelper', 'Total days walked')}</p>
            </div>

            <div
              className="rounded-xl px-4 py-4"
              style={{ background: 'rgba(120,220,160,0.05)', border: '1px solid rgba(120,220,160,0.11)' }}
              data-testid="stat-journey-score"
            >
              <p className="text-[30px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(120,220,160,1.0)' }}>{journeyScore.toLocaleString()}</p>
              <p className="text-[11px] mt-1 font-semibold" style={{ color: 'rgba(255,255,255,0.50)' }}>{t('profile.stepsWalked', 'Steps Walked')}</p>
              <p className="text-[9px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>&nbsp;</p>
            </div>
          </div>
        )}
      </div>

      {/* ── Footer: Settings / Admin / Sign out ─────────────────────────────── */}
      {isAuthenticated && (
        <div className="mt-8 pt-6 border-t space-y-0.5" style={{ borderColor: 'rgba(255,255,255,0.07)', opacity: 0.62 }}>
          <Link href="/settings" className="block">
            <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/20 transition-colors" data-testid="link-profile-settings">
              <Settings className="w-4 h-4" />
              {t('settings.title')}
            </button>
          </Link>
          {userData?.isAdmin && (
            <Link href="/admin" className="block">
              <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/20 transition-colors" data-testid="link-profile-admin">
                <Shield className="w-4 h-4" />
                {t('profile.adminPanel')}
              </button>
            </Link>
          )}
          <button
            className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-destructive/70 hover:text-destructive rounded-lg hover:bg-destructive/5 transition-colors"
            onClick={() => logout()}
            data-testid="button-profile-logout"
          >
            <LogOut className="w-4 h-4" />
            {t('nav.signOut')}
          </button>
        </div>
      )}

      <EditProfileSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        currentProfile={profile}
        currentDisplayName={displayName}
        currentAvatarSrc={avatarSrc}
      />

    </div>
  );
}

function EditProfileSheet({
  open,
  onClose,
  currentProfile,
  currentDisplayName,
  currentAvatarSrc,
}: {
  open: boolean;
  onClose: () => void;
  currentProfile?: Profile;
  currentDisplayName: string;
  currentAvatarSrc: string | null;
}) {
  const { toast } = useToast();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [phone, setPhone] = useState('');
  const [allowFindByPhone, setAllowFindByPhone] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [privacySaving, setPrivacySaving] = useState(false);

  const { data: userSettings } = useQuery<{ allowFindByPhone: boolean }>({
    queryKey: ['/api/settings'],
    enabled: isAuthenticated && open,
  });

  useEffect(() => {
    if (userSettings?.allowFindByPhone !== undefined) {
      setAllowFindByPhone(userSettings.allowFindByPhone);
    }
  }, [userSettings]);

  const initForm = useCallback(() => {
    setDisplayName(currentProfile?.displayName || currentDisplayName || '');
    setUsername(currentProfile?.username || '');
    setBio(currentProfile?.bio || '');
    setPhone(currentProfile?.phone || '');
    setPreviewUrl(null);
    setPendingFile(null);
    setUploadingPhoto(false);
    setRemovePhoto(false);
  }, [currentProfile, currentDisplayName]);

  useEffect(() => {
    if (open) initForm();
  }, [open]);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen) onClose();
  };

  const saveProfileMutation = useMutation({
    mutationFn: async (data: { displayName: string; username: string; bio: string; phone: string; profileImageUrl?: string | null }) => {
      return apiRequest('PATCH', '/api/profiles/me', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profiles/me'] });
      queryClient.invalidateQueries({ queryKey: ['/api/leaderboard'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/social/user'] });
      toast({ title: t('profile.profileUpdated', 'Profile updated') });
      onClose();
    },
    onError: () => {
      toast({ title: t('profile.somethingWentWrong', 'Something went wrong. Try again.') });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: t('profile.pleaseChooseImage', 'Please choose an image file.') });
      return;
    }
    setPendingFile(file);
    setRemovePhoto(false);
    const reader = new FileReader();
    reader.onload = ev => setPreviewUrl(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setRemovePhoto(true);
    setPendingFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSave = async () => {
    const trimmedUsername = username.trim().toLowerCase();
    if (trimmedUsername && !/^[a-z0-9_]{3,30}$/.test(trimmedUsername)) {
      toast({ title: t('profile.usernameRules', 'Username can be 3 to 30 characters: letters, numbers, and underscores.') });
      return;
    }

    let profileImageUrl: string | null | undefined = undefined;

    if (removePhoto) {
      profileImageUrl = null;
    } else if (pendingFile) {
      setUploadingPhoto(true);
      try {
        const formData = new FormData();
        formData.append('photo', pendingFile);
        const res = await fetch('/api/profile/upload-photo', { method: 'POST', body: formData, credentials: 'include' });
        if (!res.ok) throw new Error('Upload failed');
        const { url } = await res.json();
        profileImageUrl = url;
      } catch {
        toast({ title: t('profile.photoUploadFailed', 'Photo could not be uploaded. Try again.') });
        setUploadingPhoto(false);
        return;
      }
      setUploadingPhoto(false);
    }

    setPrivacySaving(true);
    let privacyFailed = false;
    try {
      await apiRequest('PATCH', '/api/social/privacy', { allowFindByPhone });
      queryClient.invalidateQueries({ queryKey: ['/api/settings'] });
    } catch {
      privacyFailed = true;
    } finally {
      setPrivacySaving(false);
    }

    try {
      await saveProfileMutation.mutateAsync({
        displayName: displayName.trim(),
        username: trimmedUsername,
        bio: bio.trim(),
        phone: phone.trim(),
        ...(profileImageUrl !== undefined && { profileImageUrl }),
      });
      if (privacyFailed) {
        toast({ title: t('profile.privacySaveFailed', 'Profile saved, but the privacy setting could not be updated. Try again.') });
      }
    } catch {
    }
  };

  const shownAvatar = removePhoto ? null : previewUrl || currentAvatarSrc;
  const shownName = displayName || currentDisplayName || t('profile.member', 'Member');
  const isBusy = uploadingPhoto || saveProfileMutation.isPending || privacySaving;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl max-h-[90vh] overflow-y-auto overscroll-contain pb-safe">
        <SheetHeader className="mb-5">
          <SheetTitle className="text-lg font-display">{t('profile.editProfile', 'Edit Profile')}</SheetTitle>
        </SheetHeader>

        <div className="space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              {shownAvatar ? (
                <img src={shownAvatar} alt="Profile" className="w-24 h-24 rounded-full object-cover border-2 border-primary/30" />
              ) : (
                <div className="w-24 h-24 rounded-full bg-primary/15 border-2 border-primary/30 flex items-center justify-center">
                  <span className="text-3xl font-bold text-primary">
                    {shownName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                </div>
              )}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md"
                data-testid="button-change-photo"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileChange} data-testid="input-profile-photo" />
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="text-xs gap-1.5" onClick={() => fileInputRef.current?.click()} data-testid="button-upload-photo">
                <Camera className="w-3.5 h-3.5" />
                {pendingFile ? t('profile.changePhoto', 'Change photo') : t('profile.uploadPhoto', 'Upload photo')}
              </Button>
              {(shownAvatar || currentAvatarSrc) && !removePhoto && (
                <Button variant="outline" size="sm" className="text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/5" onClick={handleRemovePhoto} data-testid="button-remove-photo">
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('profile.removePhoto', 'Remove')}
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.nameLabel', 'Name')}</label>
              <Input value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder={t('profile.namePlaceholder', 'Your name')} maxLength={60} data-testid="input-display-name" />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.usernameLabel', 'Username')}</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                <Input value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))} placeholder="yourname" className="pl-7" maxLength={30} data-testid="input-username" />
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t('profile.usernameHint', '3-30 characters, letters, numbers, underscores only')}</p>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.bioLabel', 'Bio')}</label>
              <Textarea value={bio} onChange={e => setBio(e.target.value)} placeholder={t('profile.bioPlaceholder', 'A short note about your journey...')} maxLength={200} rows={3} data-testid="input-bio" />
              <p className="text-xs text-muted-foreground mt-1 text-right">{bio.length}/200</p>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                {t('profile.phoneLabel', 'Phone number')}
                <span className="text-xs font-normal text-muted-foreground ml-1">({t('common.optional', 'optional')})</span>
              </label>
              <Input
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder={t('profile.phonePlaceholder', '+1 555 000 0000')}
                type="tel"
                data-testid="input-phone"
              />
              <div className="flex items-center justify-between mt-2.5 py-2 px-3 rounded-lg bg-muted/20 border border-border/20">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground">{t('profile.allowFindByPhone', 'Allow friends to find me by phone')}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{t('profile.allowFindByPhoneHint', 'Let contacts who have your number discover you on Upper Room')}</p>
                </div>
                <Switch
                  checked={allowFindByPhone}
                  onCheckedChange={setAllowFindByPhone}
                  disabled={!phone.trim()}
                  data-testid="switch-allow-find-by-phone"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={onClose} disabled={isBusy} data-testid="button-cancel-edit">
              <X className="w-4 h-4 mr-1.5" />
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button className="flex-1 gap-2" onClick={handleSave} disabled={isBusy} data-testid="button-save-profile">
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              {uploadingPhoto ? t('profile.uploading', 'Uploading...') : t('profile.saveChanges', 'Save changes')}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
