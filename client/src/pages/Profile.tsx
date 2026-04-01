import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { User, LogOut, Settings, Shield, Loader2, Pencil, Camera, X, Check, Trash2, BookMarked, ChevronDown, ChevronUp, ChevronRight, Radio, MessageCircleQuestion, Sparkles, Plus, StickyNote, Clock } from "lucide-react";
import { BadgePng } from "@/components/BadgePng";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link } from "wouter";
import type { UserJourney, Profile, AchievementsResponse } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";
import { getTitleInfo, getTitleI18nKey, getTitleStyle, TITLE_ORDER, MILESTONE_SECTIONS, getBadgeDef, type BadgeDef } from "@/lib/badges";
import { useToast } from "@/hooks/use-toast";
import { StageAvatar } from "@/components/StageAvatar";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { OpenMyRoomModal } from "@/components/OpenMyRoomModal";
import { ENABLE_ROOMS } from "@/lib/featureFlags";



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
  const { user, logout, isAuthenticated } = useAuth();
  const isInstitutional = (user as any)?.isInstitutional === true;
  const { data: userData } = useCurrentUser();
  const { data: progress } = useProgress();
  const [editOpen, setEditOpen] = useState(false);
  const [bioExpanded, setBioExpanded] = useState(false);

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

  const { data: verseCollections } = useQuery<Array<{ id: number; name: string; verseCount: number }>>({
    queryKey: ['/api/verse-collections'],
    enabled: isAuthenticated,
  });

  const { data: scriptureQuestions } = useQuery<Array<{
    id: number; userId: string; scriptureReference: string; bookName: string; chapter: number;
    questionText: string; status: string; answerText: string | null; createdAt: string; answeredAt: string | null;
  }>>({
    queryKey: ['/api/scripture-questions'],
    enabled: isAuthenticated,
  });

  const [expandedCollection, setExpandedCollection] = useState<number | null>(null);
  const [expandedQuestionId, setExpandedQuestionId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'progress' | 'walk'>(() => {
    const stored = (() => { try { return localStorage.getItem('profile_tab'); } catch { return null; } })();
    if (stored === 'spiritual') return 'walk';
    if (stored === 'walk' || stored === 'progress') return stored as 'progress' | 'walk';
    return 'progress';
  });
  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const { role: sessionRole, participantCount: sessionParticipantCount } = useListeningSession();

  useEffect(() => {
    if (isInstitutional) setActiveTab('walk');
  }, [isInstitutional]);

  useEffect(() => {
    if (!verseCollections) return;
    const withVerses = verseCollections.filter(c => c.verseCount > 0);
    if (withVerses.length === 1 && expandedCollection !== withVerses[0].id) {
      setExpandedCollection(withVerses[0].id);
    }
  }, [verseCollections]);

  const { data: expandedVerses } = useQuery<Array<{ id: number; verseText: string; verseReference: string; savedAt: string }>>({
    queryKey: ['/api/saved-verses', expandedCollection],
    enabled: isAuthenticated && expandedCollection !== null,
  });

  const deleteVerseMutation = useMutation({
    mutationFn: (verseId: number) => apiRequest('DELETE', `/api/saved-verses/${verseId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', expandedCollection] });
      queryClient.invalidateQueries({ queryKey: ['/api/verse-collections'] });
    },
  });


  const deleteQuestionMutation = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/scripture-questions/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      if (expandedQuestionId !== null) setExpandedQuestionId(null);
    },
  });

  const [editingNoteVerseId, setEditingNoteVerseId] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [showAddQuestion, setShowAddQuestion] = useState(false);
  const [questionsOpen, setQuestionsOpen] = useState(true);
  const [messagesOpen, setMessagesOpen] = useState(true);
  const [newQuestionText, setNewQuestionText] = useState('');

  const updateNoteMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string | null }) =>
      apiRequest('PATCH', `/api/saved-verses/${id}/note`, { note }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/saved-verses', expandedCollection] });
      setEditingNoteVerseId(null);
      setNoteDraft('');
    },
  });

  const createQuestionMutation = useMutation({
    mutationFn: (questionText: string) =>
      apiRequest('POST', '/api/scripture-questions', { questionText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/scripture-questions'] });
      setShowAddQuestion(false);
      setNewQuestionText('');
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="max-w-2xl mx-auto flex flex-col items-center justify-center py-20 space-y-6">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
          <User className="w-10 h-10 text-primary/50" />
        </div>
        <h1 className="text-2xl font-display font-bold text-foreground">{t('profile.title')}</h1>
        <p className="text-muted-foreground text-center max-w-sm">{t('profile.signInPrompt', 'Sign in to view your profile and track your progress.')}</p>
        <a href={getLoginUrl()}>
          <Button data-testid="button-signin-profile">{t('nav.signIn', 'Sign In')}</Button>
        </a>
      </div>
    );
  }

  // ─── Stat definitions (single source of truth) ──────────────────────────────
  // Current Path   = consecutive days in the Word (resets on missed day)
  // Days Active    = lifetime distinct days the user engaged meaningfully
  // Time in Word   = lifetime accumulated listening time (via scripture_progress)
  // Journey Score  = unified gamified score from time, completion, consistency, actions
  // Best Path      = longest ever consecutive streak (Milestones only, not a top card)
  const bibleCompletions = journey?.bibleCompletions || 0;
  const journeyScore     = journey?.journeyScore || 0;
  const activeDays       = journey?.journeyDaysCompleted || 0;
  const currentStreak    = journey?.currentStreak || 0;
  const bestStreak       = journey?.longestStreak || 0;

  // Time in Word: prefer journey endpoint (injected field), fall back to progress hook
  const totalSeconds = (journey as any)?.totalScriptureTime ?? progress?.totalScriptureTime ?? 0;
  const totalHours   = Math.floor(totalSeconds / 3600);

  // Action counts injected by /api/progress/journey alongside journey fields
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

  const collectionsWithVerses = (verseCollections || []).filter(c => c.verseCount > 0);
  const isSingleCollection = collectionsWithVerses.length === 1;
  const username    = profile?.username || null;
  const bio         = profile?.bio || null;

  const titleStyle = getTitleStyle(achievements?.currentTitle || 'Seeker');

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-6 relative">
      <style>{`
        @keyframes profileGlowDrift {
          0%   { opacity: 0.55; transform: scale(1); }
          100% { opacity: 1;    transform: scale(1.06); }
        }
        @keyframes milestoneGlowPulse {
          0%   { opacity: 0.7; }
          100% { opacity: 1; }
        }
      `}</style>
      <div
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background: 'radial-gradient(ellipse at 20% 10%, rgba(212,175,55,0.05) 0%, transparent 55%), radial-gradient(ellipse at 80% 90%, rgba(100,140,255,0.03) 0%, transparent 55%)',
          animation: 'profileGlowDrift 16s ease-in-out infinite alternate',
        }}
      />

      {/* ── Section 1: Identity ─────────────────────────────────────────────── */}
      {/* Shows avatar, name, current title, username, bio, title progression   */}
      <Card className="bg-card/70 backdrop-blur-sm overflow-hidden" style={{ borderColor: titleStyle.borderColor, boxShadow: `${titleStyle.boxShadow ? titleStyle.boxShadow + ', ' : ''}inset 0 1px 0 rgba(255,255,255,0.05)` }}>
        <CardContent className="pt-5 pb-5 px-5">

          {/* Avatar + name row */}
          <div className="flex items-start gap-3">
            <StageAvatar src={avatarSrc} name={displayName} title={achievements?.currentTitle || 'Seeker'} size="xl" />
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-xl font-display font-bold text-foreground leading-tight" data-testid="text-display-name">
                {displayName}
              </p>

              {/* Current title — skeleton until achievements load */}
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

            {/* Open My Room button / Listening now indicator */}
            {ENABLE_ROOMS && sessionRole !== 'participant' && (
              <div className="mt-2.5">
                {sessionRole === 'host' ? (
                  <button
                    onClick={() => setRoomModalOpen(true)}
                    className="flex items-center gap-1.5 text-xs rounded-lg px-2.5 py-1.5 transition-colors hover:bg-muted/20"
                    style={{ border: '1px solid rgba(74,222,128,0.28)', color: 'rgba(74,222,128,0.85)' }}
                    data-testid="button-listening-now"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    {t('room.listeningNow', 'Listening now')}
                    {sessionParticipantCount > 1 && (
                      <span style={{ color: 'rgba(74,222,128,0.55)' }}>
                        · {sessionParticipantCount}
                      </span>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={() => setRoomModalOpen(true)}
                    className="flex items-center gap-1.5 text-xs rounded-lg px-2.5 py-1.5 transition-colors hover:bg-primary/10"
                    style={{ border: '1px solid rgba(212,175,55,0.25)', color: 'rgba(212,175,55,0.70)' }}
                    data-testid="button-open-my-room"
                  >
                    <Radio className="w-3 h-3" />
                    {t('room.openMyRoom', 'Open My Room')}
                  </button>
                )}
              </div>
            )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditOpen(true)}
              className="flex-shrink-0 text-muted-foreground hover:text-foreground -mt-0.5"
              data-testid="button-edit-profile"
            >
              <Pencil className="w-3.5 h-3.5" />
            </Button>
          </div>

          {/* Title progression track — journey nodes with connecting line */}
          {!isInstitutional && !achievementsLoading && achievements && (() => {
            const titleInfo = getTitleInfo(achievements.currentTitle);
            const NODE_W   = 34;
            const GAP      = 10;
            const UNIT     = NODE_W + GAP; // 44 per slot
            const N        = TITLE_ORDER.length;
            const lineLeft = NODE_W / 2;                          // 17
            const lineRight = NODE_W / 2 + (N - 1) * UNIT;       // 325
            const lineWidth = lineRight - lineLeft;                // 308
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
              <div
                className="mt-5 pt-4 border-t"
                style={{ borderColor: 'rgba(255,255,255,0.06)' }}
              >
                {/* Section label */}
                <p
                  className="text-center mb-3"
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 600,
                    letterSpacing: '0.20em',
                    textTransform: 'uppercase',
                    color: 'hsl(var(--muted-foreground) / 0.55)',
                  }}
                >
                  {t('profile.yourJourney', 'Your Journey')}
                </p>

                {/* Scroll viewport
                    paddingTop gives the node glow room above the inner content so it
                    isn't clipped by overflow-x:auto (which coerces overflow-y to auto).
                    The matching negative marginTop keeps the track at its original
                    visual position — the extra padding is invisible transparent space. */}
                <div
                  style={{ overflowX: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none', paddingTop: '24px', marginTop: '-24px' } as React.CSSProperties}
                  data-testid="your-path-row"
                >
                  {/* Inner wrapper — position context for the absolute line */}
                  <div style={{ position: 'relative', display: 'inline-flex', gap: `${GAP}px`, alignItems: 'flex-start' }}>

                    {/* Continuous path line */}
                    <div style={{
                      position: 'absolute',
                      top: '9px',
                      left: `${lineLeft}px`,
                      width: `${lineWidth}px`,
                      height: '1px',
                      background: gradientLine,
                      pointerEvents: 'none',
                    }} />

                    {/* Soft glow under the walked segment */}
                    {brightPct > 2 && (
                      <div style={{
                        position: 'absolute',
                        top: '5px',
                        left: `${lineLeft}px`,
                        width: `${curCenterX - lineLeft}px`,
                        height: '9px',
                        background: 'linear-gradient(to right, transparent 0%, hsl(var(--primary) / 0.12) 50%, hsl(var(--primary) / 0.07) 100%)',
                        filter: 'blur(3px)',
                        pointerEvents: 'none',
                        borderRadius: '4px',
                      }} />
                    )}

                    {/* Nodes */}
                    {TITLE_ORDER.map((tKey, idx) => {
                      const isCurrent = idx === titleInfo.index;
                      const isPast    = idx < titleInfo.index;
                      return (
                        <div
                          key={tKey}
                          className="flex flex-col items-center flex-shrink-0"
                          style={{ width: `${NODE_W}px` }}
                        >
                          {/* Fixed-height dot container — keeps path line aligned */}
                          <div style={{ height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
                            {isCurrent ? (
                              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {/* Ambient glow ring */}
                                <div style={{
                                  position: 'absolute',
                                  width: '28px', height: '28px',
                                  borderRadius: '50%',
                                  background: 'rgba(212,175,55,0.18)',
                                  filter: 'blur(5px)',
                                }} />
                                <div style={{
                                  position: 'relative',
                                  width: '9px', height: '9px',
                                  borderRadius: '50%',
                                  background: '#D4AF37',
                                  boxShadow: '0 0 10px rgba(212,175,55,0.6)',
                                }} />
                              </div>
                            ) : isPast ? (
                              <Check
                                style={{ width: '9px', height: '9px', color: '#D4AF37', opacity: 0.75, strokeWidth: 3 }}
                              />
                            ) : (
                              <div style={{
                                width: '4px', height: '4px',
                                borderRadius: '50%',
                                background: 'hsl(var(--muted-foreground) / 0.22)',
                              }} />
                            )}
                          </div>

                          {/* Label */}
                          <span style={{
                            display: 'block',
                            fontSize: '8px',
                            textAlign: 'center',
                            marginTop: '3px',
                            lineHeight: 1.2,
                            fontWeight: isCurrent ? 600 : 400,
                            color: isCurrent
                              ? '#D4AF37'
                              : isPast
                              ? 'rgba(212,175,55,0.75)'
                              : 'hsl(var(--muted-foreground) / 0.40)',
                          }}>
                            {t(getTitleI18nKey(tKey), tKey)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Supporting identity text */}
                <p style={{
                  textAlign: 'center',
                  marginTop: '10px',
                  fontFamily: 'var(--font-serif)',
                  fontStyle: 'italic',
                  fontSize: '11.5px',
                  color: 'hsl(var(--primary) / 0.52)',
                  letterSpacing: '0.01em',
                }}>
                  {t('profile.walkingAs', { role: t(getTitleI18nKey(achievements.currentTitle), achievements.currentTitle), defaultValue: 'You are walking as a {{role}}' })}
                </p>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* ── Tab bar ─────────────────────────────────────────────────────────── */}
      <div className="flex border-b border-border/20" role="tablist">
        {(['progress', 'walk'] as const).filter(tab => !isInstitutional || tab === 'walk').map(tab => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setActiveTab(tab);
                try { localStorage.setItem('profile_tab', tab); } catch {}
              }}
              className="flex-1 py-4 relative transition-all duration-200"
              style={{
                fontSize: isActive ? 16 : 15,
                fontWeight: isActive ? 700 : 500,
                letterSpacing: isActive ? '-0.01em' : '0',
                color: isActive
                  ? 'hsl(var(--primary))'
                  : 'hsl(var(--muted-foreground) / 0.72)',
                textShadow: isActive
                  ? '0 0 18px hsl(var(--primary) / 0.60)'
                  : 'none',
              }}
              data-testid={`tab-${tab}`}
            >
              {tab === 'progress'
                ? t('profile.tabMyWalk', 'My Walk')
                : t('profile.tabTreasures', 'HIS WORD')}
              {isActive && (
                <span
                  className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-full transition-all duration-200"
                  style={{
                    width: 60,
                    height: 3,
                    background: 'hsl(var(--primary))',
                    boxShadow: '0 0 12px hsl(var(--primary) / 0.65)',
                  }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Progress tab ────────────────────────────────────────────────────── */}
      {activeTab === 'progress' && (
        <div className="space-y-4">
          {/* My Progress — 4 stat cards */}
          {journeyLoading ? (
            <Card className="bg-card/70 backdrop-blur-sm animate-pulse">
              <CardContent className="py-5 px-5 space-y-4">
                <div className="h-3 w-20 rounded bg-muted/30" />
                <div className="grid grid-cols-2 gap-3">
                  {[0,1,2,3].map(i => (
                    <div key={i} className="h-[88px] rounded-xl bg-muted/20" />
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card/70 backdrop-blur-sm" style={{ borderColor: titleStyle.borderColor, boxShadow: titleStyle.boxShadow }}>
              <CardContent className="py-5 px-5 space-y-4">
                <p className="text-[11px] font-semibold text-muted-foreground/70 uppercase tracking-widest" data-testid="text-my-progress-label">
                  {t('profile.myProgress', 'My Progress')}
                </p>

                <div className="grid grid-cols-2 gap-3.5 text-center">
                  <div
                    className="py-5 px-3 rounded-xl"
                    style={{
                      background: 'radial-gradient(ellipse at 50% 35%, rgba(255,140,60,0.09) 0%, transparent 68%)',
                      border: '1px solid rgba(255,140,60,0.14)',
                    }}
                    data-testid="stat-current-streak"
                  >
                    <p className="text-[28px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(255,168,80,1.0)' }}>
                      {currentStreak}
                    </p>
                    <p className="text-[11px] mt-1.5 leading-tight font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.45)' }}>
                      {t('profile.currentStreak', 'Current Path')}
                    </p>
                    <p className="text-[9.5px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>
                      {t('profile.currentPathHelper', 'Consecutive days in the Word')}
                    </p>
                  </div>

                  <div
                    className="py-5 px-3 rounded-xl"
                    style={{
                      background: 'radial-gradient(ellipse at 50% 35%, rgba(212,175,55,0.10) 0%, transparent 68%)',
                      border: '1px solid rgba(212,175,55,0.14)',
                    }}
                    data-testid="stat-time-in-word"
                  >
                    <p className="text-[28px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(212,175,55,1.0)' }}>
                      {formatTimeInWord(totalSeconds)}
                    </p>
                    <p className="text-[11px] mt-1.5 leading-tight font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.45)' }}>
                      {t('profile.timeWithGod', 'Time in the Word')}
                    </p>
                    <p className="text-[9.5px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>
                      {t('profile.timeHelper', 'Lifetime listening')}
                    </p>
                  </div>

                  <div
                    className="py-5 px-3 rounded-xl"
                    style={{
                      background: 'radial-gradient(ellipse at 50% 35%, rgba(100,210,140,0.08) 0%, transparent 68%)',
                      border: '1px solid rgba(100,210,140,0.12)',
                    }}
                    data-testid="stat-journey-score"
                  >
                    <p className="text-[28px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(120,220,160,1.0)' }}>
                      {journeyScore.toLocaleString()}
                    </p>
                    <p className="text-[11px] mt-1.5 leading-tight font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.45)' }}>
                      {t('profile.stepsWalked', 'Steps Walked')}
                    </p>
                    <p className="text-[9.5px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>
                      &nbsp;
                    </p>
                  </div>

                  <div
                    className="py-5 px-3 rounded-xl"
                    style={{
                      background: 'radial-gradient(ellipse at 50% 35%, rgba(100,160,255,0.08) 0%, transparent 68%)',
                      border: '1px solid rgba(100,160,255,0.12)',
                    }}
                    data-testid="stat-active-days"
                  >
                    <p className="text-[28px] font-display font-bold leading-tight tabular-nums" style={{ color: 'rgba(140,180,255,1.0)' }}>
                      {activeDays}
                    </p>
                    <p className="text-[11px] mt-1.5 leading-tight font-medium tracking-wide" style={{ color: 'rgba(255,255,255,0.45)' }}>
                      {t('profile.activeDays', 'Days Active')}
                    </p>
                    <p className="text-[9.5px] mt-0.5 leading-tight" style={{ color: 'rgba(255,255,255,0.22)' }}>
                      {t('profile.activeDaysHelper', 'Total days walked')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Milestones — compact, no "level x of y" text */}
          {!achievementsLoading && achievements && (() => {
            const earnedSet = new Set((achievements.badges || []).map((b: { id: string }) => b.id));
            const CATEGORY_ORDER = ['consistency', 'time', 'completion', 'action'] as const;
            const summaryBadges = CATEGORY_ORDER.map(cat => {
              const section = MILESTONE_SECTIONS.find(s => s.key === cat);
              if (!section) return null;
              const allInSection = section.badgeIds.map(id => getBadgeDef(id)).filter((d): d is BadgeDef => !!d && !!d.imagePath);
              const earnedInSection = allInSection.filter(d => earnedSet.has(d.id));
              if (earnedInSection.length === 0) return null;
              const highest = earnedInSection[earnedInSection.length - 1];
              const catLabel = cat === 'consistency' ? t('milestones.consistency', 'Consistency')
                : cat === 'time'       ? t('milestones.time', 'Time')
                : cat === 'completion' ? t('milestones.completion', 'Completion')
                : t('milestones.action', 'Action');
              const achievementValue = t(`milestones.badges.${highest.id}`, highest.name);
              return { def: highest, category: cat, catLabel, achievementValue };
            }).filter((b): b is NonNullable<typeof b> => b !== null);

            if (summaryBadges.length === 0) return null;

            return (
              <Card
                className="bg-card/70 backdrop-blur-sm overflow-hidden relative"
                style={{
                  borderColor: titleStyle.borderColor,
                  boxShadow: `${titleStyle.boxShadow ? titleStyle.boxShadow + ', ' : ''}inset 0 1px 0 rgba(255,255,255,0.05), 0 2px 20px rgba(0,0,0,0.18)`,
                }}
                data-testid="card-milestones"
              >
                <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(175deg, rgba(212,175,55,0.05) 0%, transparent 40%)' }} />
                <CardContent className="relative py-6 px-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] mb-5" style={{ color: 'rgba(212,175,55,0.80)' }}>
                    {t('profile.milestones', 'Milestones')}
                  </p>
                  <div className="flex justify-center gap-4">
                    {summaryBadges.map(({ def, category, catLabel, achievementValue }) => (
                      <div key={category} className="flex flex-col items-center gap-2" style={{ width: 76 }} data-testid={`milestone-best-${category}`}>
                        <div className="relative w-[64px] h-[64px] flex items-center justify-center flex-shrink-0">
                          <div
                            className="absolute inset-0 rounded-full pointer-events-none"
                            style={{
                              background: 'radial-gradient(ellipse at 50% 50%, rgba(212,175,55,0.18) 0%, rgba(212,175,55,0.04) 45%, transparent 70%)',
                              transform: 'scale(1.55)',
                              animation: 'milestoneGlowPulse 5s ease-in-out infinite alternate',
                            }}
                          />
                          {def.imagePath && <BadgePng imagePath={def.imagePath} alt={def.name} size="large" earned />}
                        </div>
                        <div className="text-center space-y-0.5 w-full">
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] leading-none" style={{ color: 'rgba(212,175,55,0.85)' }}>
                            {catLabel}
                          </p>
                          {achievementValue ? (
                            <p className="text-[11px] font-semibold text-foreground/90 leading-tight tabular-nums">
                              {achievementValue}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })()}
          {/* Questions for the HOLY SPIRIT — waiting only */}
          {(() => {
            const waitingQuestions = (scriptureQuestions || []).filter(q => q.status !== 'answered');
            return (
              <div className="mt-2">
                <div className="flex items-center gap-2 mb-4">
                  <MessageCircleQuestion className="w-3.5 h-3.5" style={{ color: 'rgba(120,160,255,0.85)' }} />
                  <span className="text-[11.5px] font-bold uppercase tracking-[0.16em]" style={{ color: 'rgba(120,160,255,0.85)' }}>
                    {t('profile.questionsSection', 'Questions for the HOLY SPIRIT')}
                  </span>
                  {waitingQuestions.length > 0 && (
                    <span className="text-[10px] font-semibold" style={{ color: 'rgba(120,160,255,0.45)' }}>
                      {waitingQuestions.length}
                    </span>
                  )}
                  <button
                    className="ml-auto flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                    style={{ color: 'rgba(120,160,255,0.65)', border: '1px solid rgba(120,160,255,0.18)', background: 'rgba(120,160,255,0.05)' }}
                    onClick={() => { setShowAddQuestion(v => !v); setNewQuestionText(''); }}
                    data-testid="button-toggle-add-question"
                  >
                    <Plus className="w-3 h-3" />
                    {t('profile.askQuestion', 'Ask a question')}
                  </button>
                </div>

                {showAddQuestion && (
                  <div className="mb-4 rounded-xl overflow-hidden" style={{ background: 'rgba(120,160,255,0.04)', border: '1px solid rgba(120,160,255,0.18)' }}>
                    <div className="p-3.5 space-y-2.5">
                      <textarea
                        value={newQuestionText}
                        onChange={e => setNewQuestionText(e.target.value)}
                        placeholder={t('profile.newQuestionPlaceholder', 'What are you asking the Holy Spirit?...')}
                        rows={3}
                        className="w-full rounded-xl px-3.5 py-2.5 text-sm text-foreground resize-none outline-none"
                        style={{ background: 'rgba(120,160,255,0.06)', border: '1px solid rgba(120,160,255,0.20)', lineHeight: 1.55 }}
                        autoFocus
                        data-testid="textarea-new-question"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => { if (newQuestionText.trim()) createQuestionMutation.mutate(newQuestionText.trim()); }}
                          disabled={!newQuestionText.trim() || createQuestionMutation.isPending}
                          className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all disabled:opacity-40"
                          style={{ background: 'rgba(120,160,255,0.18)', color: 'rgba(120,160,255,0.85)', border: '1px solid rgba(120,160,255,0.22)' }}
                          data-testid="button-submit-new-question"
                        >
                          {createQuestionMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                          {t('profile.saveAnswer', 'Save')}
                        </button>
                        <button
                          onClick={() => { setShowAddQuestion(false); setNewQuestionText(''); }}
                          className="text-[11px] px-2.5 py-1.5 rounded-lg transition-all"
                          style={{ color: 'rgba(255,255,255,0.35)' }}
                          data-testid="button-cancel-new-question"
                        >
                          {t('common.cancel', 'Cancel')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {waitingQuestions.length > 0 ? (
                  <div className="space-y-2.5">
                    {waitingQuestions.map(q => {
                      const dateStr = (() => {
                        try { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(q.createdAt)); } catch { return ''; }
                      })();
                      return (
                        <div
                          key={q.id}
                          className="rounded-xl px-4 py-3.5"
                          style={{ background: 'rgba(255,255,255,0.024)', border: '1px solid rgba(255,255,255,0.07)' }}
                          data-testid={`card-question-waiting-${q.id}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <span
                                className="inline-block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full mb-2"
                                style={{ background: 'rgba(120,160,255,0.10)', color: 'rgba(120,160,255,0.55)', border: '1px solid rgba(120,160,255,0.15)' }}
                              >
                                {t('profile.questionWaiting', 'Waiting')}
                              </span>
                              <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)', lineHeight: 1.55 }}>
                                {q.questionText}
                              </p>
                              {dateStr && (
                                <p className="text-[10px] mt-2" style={{ color: 'rgba(255,255,255,0.28)' }}>{dateStr}</p>
                              )}
                            </div>
                            <button
                              onClick={() => deleteQuestionMutation.mutate(q.id)}
                              disabled={deleteQuestionMutation.isPending}
                              className="flex-shrink-0 mt-0.5 opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity"
                              style={{ color: 'rgba(255,80,80,0.35)' }}
                              onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.65)')}
                              onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.35)')}
                              data-testid={`button-delete-waiting-question-${q.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-7 flex flex-col items-center gap-2 text-center rounded-xl" style={{ background: 'rgba(255,255,255,0.015)', border: '1px solid rgba(255,255,255,0.055)' }}>
                    <MessageCircleQuestion className="w-5 h-5" style={{ color: 'rgba(120,160,255,0.18)' }} />
                    <p className="text-[12px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
                      {t('profile.noWaitingQuestions', 'No open questions. Hold a verse while listening to ask one.')}
                    </p>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* ── HIS WORD tab ────────────────────────────────────────────────────── */}
      {activeTab === 'walk' && (
        <div className="space-y-6">

          {/* ── Section 1: Questions for the HOLY SPIRIT ── */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: 'rgba(8,18,37,0.65)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              border: '1px solid rgba(120,160,255,0.15)',
            }}
          >
            <button
              className="w-full flex items-center gap-2.5 px-4 py-4 text-left transition-colors"
              onClick={() => setQuestionsOpen(v => !v)}
              data-testid="button-toggle-questions-panel"
            >
              <MessageCircleQuestion className="w-4 h-4 flex-shrink-0" style={{ color: 'rgba(120,160,255,0.85)' }} />
              <span className="text-[12.5px] font-bold uppercase tracking-[0.16em] flex-1" style={{ color: 'rgba(120,160,255,0.90)' }}>
                {t('profile.questionsSection', 'Questions for the HOLY SPIRIT')}
              </span>
              {(scriptureQuestions || []).length > 0 && (
                <span className="text-[10.5px] font-semibold mr-1.5" style={{ color: 'rgba(120,160,255,0.40)' }}>
                  {(scriptureQuestions || []).length}
                </span>
              )}
              {questionsOpen
                ? <ChevronUp className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(120,160,255,0.30)' }} />
                : <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(120,160,255,0.30)' }} />
              }
            </button>

            {/* Collapsed preview — always show first question so card feels inhabited */}
            {!questionsOpen && (scriptureQuestions || []).length > 0 && (
              <div className="px-4 pb-3.5 -mt-0.5">
                <p className="text-[12px] truncate" style={{ color: 'rgba(255,255,255,0.32)' }}>
                  {(scriptureQuestions || [])[0].questionText}
                </p>
              </div>
            )}

            {questionsOpen && (
              <div className="border-t" style={{ borderColor: 'rgba(120,160,255,0.10)' }}>
                <div className="px-4 pt-3 pb-1 flex justify-end">
                  <button
                    className="flex items-center gap-1 text-[10.5px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                    style={{ color: 'rgba(120,160,255,0.65)', border: '1px solid rgba(120,160,255,0.18)', background: 'rgba(120,160,255,0.06)' }}
                    onClick={() => { setShowAddQuestion(v => !v); setNewQuestionText(''); }}
                    data-testid="button-toggle-add-question-treasures"
                  >
                    <Plus className="w-3 h-3" />
                    {t('profile.askQuestion', 'Ask a question')}
                  </button>
                </div>

                {showAddQuestion && (
                  <div className="mx-4 mb-3 rounded-xl overflow-hidden" style={{ background: 'rgba(120,160,255,0.04)', border: '1px solid rgba(120,160,255,0.18)' }}>
                    <div className="p-3.5 space-y-2.5">
                      <textarea
                        value={newQuestionText}
                        onChange={e => setNewQuestionText(e.target.value)}
                        placeholder={t('profile.newQuestionPlaceholder', 'What are you asking the Holy Spirit?...')}
                        rows={3}
                        className="w-full rounded-xl px-3.5 py-2.5 text-sm text-foreground resize-none outline-none"
                        style={{ background: 'rgba(120,160,255,0.06)', border: '1px solid rgba(120,160,255,0.20)', lineHeight: 1.55 }}
                        autoFocus
                        data-testid="textarea-new-question-treasures"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => { if (newQuestionText.trim()) createQuestionMutation.mutate(newQuestionText.trim()); }}
                          disabled={!newQuestionText.trim() || createQuestionMutation.isPending}
                          className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all disabled:opacity-40"
                          style={{ background: 'rgba(120,160,255,0.18)', color: 'rgba(120,160,255,0.85)', border: '1px solid rgba(120,160,255,0.22)' }}
                          data-testid="button-submit-new-question-treasures"
                        >
                          {createQuestionMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                          {t('profile.saveAnswer', 'Save')}
                        </button>
                        <button
                          onClick={() => { setShowAddQuestion(false); setNewQuestionText(''); }}
                          className="text-[11px] px-2.5 py-1.5 rounded-lg transition-all"
                          style={{ color: 'rgba(255,255,255,0.35)' }}
                          data-testid="button-cancel-new-question-treasures"
                        >
                          {t('common.cancel', 'Cancel')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="px-4 pb-4">
                  {(scriptureQuestions || []).length > 0 ? (
                    <div className="space-y-3">
                      {(scriptureQuestions || []).map(q => {
                        const isExpanded = expandedQuestionId === q.id;
                        const dateStr = (() => {
                          try { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(q.createdAt)); } catch { return ''; }
                        })();
                        const answeredDateStr = q.answeredAt ? (() => {
                          try { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(q.answeredAt)); } catch { return ''; }
                        })() : '';
                        return (
                          <div
                            key={q.id}
                            className="group rounded-xl overflow-hidden"
                            style={{
                              background: isExpanded ? 'rgba(120,160,255,0.05)' : 'rgba(255,255,255,0.028)',
                              border: isExpanded ? '1px solid rgba(120,160,255,0.20)' : '1px solid rgba(120,160,255,0.09)',
                              transition: 'border-color 0.2s, background 0.2s',
                            }}
                            data-testid={`card-question-${q.id}`}
                          >
                            <button
                              className="w-full px-4 py-3.5 text-left"
                              onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                              data-testid={`button-expand-question-${q.id}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                                    {q.scriptureReference && (
                                      <span className="text-[10.5px] font-semibold" style={{ color: 'rgba(120,160,255,0.72)' }}>
                                        {q.scriptureReference}
                                      </span>
                                    )}
                                    <span
                                      className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full"
                                      style={q.status === 'answered' ? {
                                        background: 'rgba(100,200,120,0.14)',
                                        color: 'rgba(100,200,120,0.82)',
                                        border: '1px solid rgba(100,200,120,0.22)',
                                      } : {
                                        background: 'rgba(120,160,255,0.09)',
                                        color: 'rgba(120,160,255,0.60)',
                                        border: '1px solid rgba(120,160,255,0.16)',
                                      }}
                                    >
                                      {q.status !== 'answered' && (
                                        <Clock className="w-2.5 h-2.5 flex-shrink-0" />
                                      )}
                                      {q.status === 'answered'
                                        ? t('profile.questionAnswered', 'Answered')
                                        : t('profile.questionWaiting', 'Awaiting Answer')
                                      }
                                    </span>
                                  </div>
                                  <p className="text-[13px] font-medium leading-relaxed" style={{ color: 'rgba(255,255,255,0.78)', lineHeight: 1.58 }}>
                                    {q.questionText}
                                  </p>
                                  {dateStr && !isExpanded && (
                                    <p className="text-[10px] mt-1.5" style={{ color: 'rgba(255,255,255,0.28)' }}>{dateStr}</p>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 flex-shrink-0 mt-0.5">
                                  {isExpanded
                                    ? <ChevronUp className="w-3.5 h-3.5" style={{ color: 'rgba(120,160,255,0.30)' }} />
                                    : <ChevronDown className="w-3.5 h-3.5" style={{ color: 'rgba(120,160,255,0.30)' }} />
                                  }
                                </div>
                              </div>
                            </button>

                            {isExpanded && (
                              <div className="px-4 pb-4 space-y-3 border-t" style={{ borderColor: 'rgba(120,160,255,0.10)' }}>
                                <div className="pt-3">
                                  {dateStr && <p className="text-[10px]" style={{ color: 'rgba(255,255,255,0.32)' }}>{t('profile.asked', 'Asked')} {dateStr}</p>}
                                </div>
                                {q.answerText && (() => {
                                  const parts = q.answerText.split('\n\n');
                                  const verseRef = parts.length > 1 ? parts[0] : null;
                                  const verseBody = parts.length > 1 ? parts.slice(1).join('\n\n') : q.answerText;
                                  return (
                                    <div className="rounded-xl px-3.5 py-3.5" style={{ background: 'rgba(100,200,120,0.06)', border: '1px solid rgba(100,200,120,0.18)' }}>
                                      <div className="flex items-center gap-2 mb-2">
                                        <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'rgba(100,200,120,0.80)' }}>
                                          {t('profile.answerReceived', 'HIS ANSWER')}
                                        </p>
                                        {answeredDateStr && (
                                          <span className="text-[9.5px]" style={{ color: 'rgba(255,255,255,0.28)' }}>{answeredDateStr}</span>
                                        )}
                                      </div>
                                      {verseRef && (
                                        <p className="text-[10.5px] font-semibold mb-1.5" style={{ color: 'rgba(212,175,55,0.80)' }}>
                                          {verseRef}
                                        </p>
                                      )}
                                      <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.82)', fontStyle: 'italic', lineHeight: 1.65 }}>
                                        {verseBody}
                                      </p>
                                    </div>
                                  );
                                })()}
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => deleteQuestionMutation.mutate(q.id)}
                                    disabled={deleteQuestionMutation.isPending}
                                    className="flex items-center gap-1 text-[11px] px-2.5 py-1.5 rounded-lg transition-all"
                                    style={{ color: 'rgba(255,80,80,0.38)', border: '1px solid rgba(255,80,80,0.10)' }}
                                    onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.65)')}
                                    onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.38)')}
                                    data-testid={`button-delete-question-${q.id}`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-8 flex flex-col items-center gap-2.5 text-center rounded-xl" style={{ background: 'rgba(120,160,255,0.02)', border: '1px solid rgba(120,160,255,0.08)' }}>
                      <MessageCircleQuestion className="w-6 h-6" style={{ color: 'rgba(120,160,255,0.18)' }} />
                      <p className="text-[12.5px]" style={{ color: 'rgba(255,255,255,0.28)' }}>
                        {t('profile.noQuestions', 'Hold any verse while listening, then tap "Ask a Question".')}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* ── Section 2: HIS MESSAGE TO ME ── */}
          <div
            className="rounded-2xl overflow-hidden"
            style={{
              background: 'rgba(8,18,37,0.65)',
              backdropFilter: 'blur(10px)',
              WebkitBackdropFilter: 'blur(10px)',
              border: '1px solid rgba(255,215,0,0.15)',
              boxShadow: '0 0 32px rgba(212,175,55,0.06), 0 1px 0 rgba(255,215,0,0.08) inset',
            }}
          >
            <button
              className="w-full flex items-center gap-2.5 px-4 py-4 text-left transition-colors"
              onClick={() => setMessagesOpen(v => !v)}
              data-testid="button-toggle-messages-panel"
            >
              <Sparkles className="w-4 h-4 flex-shrink-0 animate-pulse" style={{ color: 'rgba(212,175,55,0.95)', animationDuration: '3s' }} />
              <span className="text-[12.5px] font-bold uppercase tracking-[0.16em] flex-1" style={{ color: 'rgba(212,175,55,0.95)' }}>
                {t('profile.hisMessageSection', 'HIS MESSAGE TO ME')}
              </span>
              {verseCollections && verseCollections.reduce((s, c) => s + c.verseCount, 0) > 0 && (
                <span className="text-[10.5px] font-semibold mr-1.5" style={{ color: 'rgba(212,175,55,0.40)' }}>
                  {verseCollections.reduce((s, c) => s + c.verseCount, 0)}
                </span>
              )}
              {messagesOpen
                ? <ChevronUp className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.30)' }} />
                : <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" style={{ color: 'rgba(212,175,55,0.30)' }} />
              }
            </button>

            {/* Collapsed preview — always show most recent verse reference */}
            {!messagesOpen && collectionsWithVerses.length > 0 && (() => {
              const firstVerse = collectionsWithVerses[0] && (expandedVerses || []).length > 0
                ? [...(expandedVerses || [])].sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())[0]
                : null;
              return firstVerse ? (
                <div className="px-4 pb-3.5 -mt-0.5">
                  <p className="text-[11.5px] font-medium truncate" style={{ color: 'rgba(212,175,55,0.55)' }}>
                    {firstVerse.verseReference}
                  </p>
                </div>
              ) : null;
            })()}

            {messagesOpen && (
            <div className="px-4 pb-4 pt-3 border-t" style={{ borderColor: 'rgba(255,215,0,0.10)' }}>

            {collectionsWithVerses.length > 0 ? (
              collectionsWithVerses.map(col => (
                <div key={col.id} className="mb-5">
                  {!isSingleCollection && (
                    <button
                      className="w-full flex items-center justify-between px-1 pb-2.5 group"
                      onClick={() => setExpandedCollection(expandedCollection === col.id ? null : col.id)}
                      data-testid={`button-verse-collection-${col.id}`}
                    >
                      <div className="flex items-center gap-2">
                        <BookMarked className="w-3 h-3" style={{ color: 'rgba(212,175,55,0.60)' }} />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'rgba(212,175,55,0.72)' }}>
                          {col.name}
                        </span>
                        <span className="text-[10px] font-semibold" style={{ color: 'rgba(212,175,55,0.32)' }}>{col.verseCount}</span>
                      </div>
                      {expandedCollection === col.id
                        ? <ChevronUp className="w-3.5 h-3.5" style={{ color: 'rgba(212,175,55,0.25)' }} />
                        : <ChevronDown className="w-3.5 h-3.5" style={{ color: 'rgba(212,175,55,0.25)' }} />
                      }
                    </button>
                  )}

                  {(isSingleCollection || expandedCollection === col.id) && (
                    <div className="space-y-3">
                      {(expandedVerses || [])
                        .slice()
                        .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime())
                        .map(v => {
                          const dateStr = (() => {
                            try { return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(v.savedAt)); } catch { return ''; }
                          })();
                          const isEditingNote = editingNoteVerseId === v.id;
                          return (
                            <div
                              key={v.id}
                              className="group relative rounded-xl px-4 py-4"
                              style={{
                                background: 'rgba(212,175,55,0.035)',
                                border: '1px solid rgba(255,215,0,0.12)',
                              }}
                              data-testid={`card-verse-${v.id}`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <p className="text-[11px] font-bold mb-2 tracking-wide" style={{ color: 'rgba(212,175,55,0.85)' }}>
                                    {v.verseReference}
                                  </p>
                                  <p className="text-[13px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.72)', fontStyle: 'italic', lineHeight: 1.68 }}>
                                    {v.verseText}
                                  </p>
                                  {dateStr && (
                                    <p className="text-[9.5px] mt-2.5 uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.28)' }}>{dateStr}</p>
                                  )}
                                </div>
                                <button
                                  onClick={() => deleteVerseMutation.mutate(v.id)}
                                  className="flex-shrink-0 mt-0.5 transition-colors opacity-0 group-hover:opacity-100"
                                  style={{ color: 'rgba(255,255,255,0.18)' }}
                                  onMouseEnter={e => (e.currentTarget.style.color = 'rgba(255,80,80,0.55)')}
                                  onMouseLeave={e => (e.currentTarget.style.color = 'rgba(255,255,255,0.18)')}
                                  data-testid={`button-delete-verse-${v.id}`}
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>

                              {/* Note display */}
                              {(v as any).note && !isEditingNote && (
                                <div className="mt-2.5 rounded-lg px-3 py-2.5" style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.14)' }}>
                                  <p className="text-[12px] leading-relaxed" style={{ color: 'rgba(255,255,255,0.62)', lineHeight: 1.58 }}>
                                    {(v as any).note}
                                  </p>
                                </div>
                              )}

                              {/* Note editor */}
                              {isEditingNote ? (
                                <div className="mt-2.5 space-y-2">
                                  <textarea
                                    value={noteDraft}
                                    onChange={e => setNoteDraft(e.target.value)}
                                    placeholder={t('profile.notePlaceholder', 'Write a personal note...')}
                                    rows={2}
                                    className="w-full rounded-xl px-3 py-2 text-sm text-foreground resize-none outline-none"
                                    style={{ background: 'rgba(212,175,55,0.06)', border: '1px solid rgba(212,175,55,0.22)', lineHeight: 1.55 }}
                                    autoFocus
                                    data-testid={`textarea-verse-note-${v.id}`}
                                  />
                                  <div className="flex gap-2">
                                    <button
                                      onClick={() => updateNoteMutation.mutate({ id: v.id, note: noteDraft.trim() || null })}
                                      disabled={updateNoteMutation.isPending}
                                      className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all disabled:opacity-40"
                                      style={{ background: 'rgba(212,175,55,0.18)', color: 'rgba(212,175,55,0.85)', border: '1px solid rgba(212,175,55,0.22)' }}
                                      data-testid={`button-save-note-${v.id}`}
                                    >
                                      {updateNoteMutation.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                      {t('profile.saveAnswer', 'Save')}
                                    </button>
                                    <button
                                      onClick={() => { setEditingNoteVerseId(null); setNoteDraft(''); }}
                                      className="text-[11px] px-2.5 py-1.5 rounded-lg"
                                      style={{ color: 'rgba(255,255,255,0.35)' }}
                                      data-testid={`button-cancel-note-${v.id}`}
                                    >
                                      {t('common.cancel', 'Cancel')}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  onClick={() => { setEditingNoteVerseId(v.id); setNoteDraft((v as any).note ?? ''); }}
                                  className="flex items-center gap-1.5 mt-2 text-[10.5px] transition-all opacity-0 group-hover:opacity-100"
                                  style={{ color: 'rgba(212,175,55,0.48)' }}
                                  data-testid={`button-edit-note-${v.id}`}
                                >
                                  <StickyNote className="w-3 h-3" />
                                  {(v as any).note
                                    ? t('profile.editNote', 'Edit note')
                                    : t('profile.addNote', 'Add a note')
                                  }
                                </button>
                              )}
                            </div>
                          );
                        })
                      }
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="py-8 flex flex-col items-center gap-2.5 text-center rounded-xl" style={{ background: 'rgba(212,175,55,0.02)', border: '1px solid rgba(255,215,0,0.08)' }}>
                <Sparkles className="w-6 h-6" style={{ color: 'rgba(212,175,55,0.22)' }} />
                <p className="text-[12.5px]" style={{ color: 'rgba(255,255,255,0.32)' }}>
                  {t('profile.noInsights', 'Hold any verse while listening to save it to HIS MESSAGE TO ME.')}
                </p>
              </div>
            )}
            </div>
            )}
          </div>

        </div>
      )}

      {/* ── Section 5: Settings ─────────────────────────────────────────────── */}
      <div className="mt-1 pt-3 border-t border-border/15 space-y-0.5">
        <Link href="/settings" className="block">
          <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/30 transition-colors" data-testid="link-profile-settings">
            <Settings className="w-4 h-4" />
            {t('settings.title')}
          </button>
        </Link>
        {userData?.isAdmin && (
          <Link href="/admin" className="block">
            <button className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm text-muted-foreground hover:text-foreground rounded-lg hover:bg-muted/30 transition-colors" data-testid="link-profile-admin">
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

      <EditProfileSheet
        open={editOpen}
        onClose={() => setEditOpen(false)}
        currentProfile={profile}
        currentDisplayName={displayName}
        currentAvatarSrc={avatarSrc}
      />

      {ENABLE_ROOMS && (
        <OpenMyRoomModal
          isOpen={roomModalOpen}
          onClose={() => setRoomModalOpen(false)}
        />
      )}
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removePhoto, setRemovePhoto] = useState(false);

  const initForm = useCallback(() => {
    setDisplayName(currentProfile?.displayName || currentDisplayName || '');
    setUsername(currentProfile?.username || '');
    setBio(currentProfile?.bio || '');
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
    mutationFn: async (data: { displayName: string; username: string; bio: string; profileImageUrl?: string | null }) => {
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

    saveProfileMutation.mutate({
      displayName: displayName.trim(),
      username: trimmedUsername,
      bio: bio.trim(),
      ...(profileImageUrl !== undefined && { profileImageUrl }),
    });
  };

  const shownAvatar = removePhoto ? null : previewUrl || currentAvatarSrc;
  const shownName = displayName || currentDisplayName || t('profile.member', 'Member');
  const isBusy = uploadingPhoto || saveProfileMutation.isPending;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl max-h-[90vh] overflow-y-auto pb-safe">
        <SheetHeader className="mb-5">
          <SheetTitle className="text-lg font-display">{t('profile.editProfile', 'Edit Profile')}</SheetTitle>
        </SheetHeader>

        <div className="space-y-6">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              {shownAvatar ? (
                <img
                  src={shownAvatar}
                  alt="Profile"
                  className="w-24 h-24 rounded-full object-cover border-2 border-primary/30"
                />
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
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
              data-testid="input-profile-photo"
            />
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs gap-1.5"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-photo"
              >
                <Camera className="w-3.5 h-3.5" />
                {pendingFile ? t('profile.changePhoto', 'Change photo') : t('profile.uploadPhoto', 'Upload photo')}
              </Button>
              {(shownAvatar || currentAvatarSrc) && !removePhoto && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/5"
                  onClick={handleRemovePhoto}
                  data-testid="button-remove-photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('profile.removePhoto', 'Remove')}
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.nameLabel', 'Name')}</label>
              <Input
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder={t('profile.namePlaceholder', 'Your name')}
                maxLength={60}
                data-testid="input-display-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.usernameLabel', 'Username')}</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">@</span>
                <Input
                  value={username}
                  onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder="yourname"
                  className="pl-7"
                  maxLength={30}
                  data-testid="input-username"
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t('profile.usernameHint', '3-30 characters, letters, numbers, underscores only')}</p>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">{t('profile.bioLabel', 'Bio')}</label>
              <Textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder={t('profile.bioPlaceholder', 'A short note about your journey...')}
                maxLength={200}
                rows={3}
                data-testid="input-bio"
              />
              <p className="text-xs text-muted-foreground mt-1 text-right">{bio.length}/200</p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={onClose}
              disabled={isBusy}
              data-testid="button-cancel-edit"
            >
              <X className="w-4 h-4 mr-1.5" />
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              className="flex-1 gap-2"
              onClick={handleSave}
              disabled={isBusy}
              data-testid="button-save-profile"
            >
              {isBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              {uploadingPhoto ? t('profile.uploading', 'Uploading...') : t('profile.saveChanges', 'Save changes')}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
