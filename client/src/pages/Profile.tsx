import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { useCurrentUser } from "@/hooks/use-user";
import { useProgress } from "@/hooks/use-progress";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { User, LogOut, Settings, Shield, Loader2, Share2, Play, BookOpen, CheckCircle2, Trophy, Flame, Calendar, Clock, TrendingUp, Star, Target, Camera, Pencil, X, Check, Trash2 } from "lucide-react";
import { ShareCard } from "@/components/ShareCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Link, useLocation } from "wouter";
import type { BookProgress as BookProgressType, UserJourney, Profile } from "@shared/schema";
import { getLevelProgress, type FaithfulServantContext } from "@/lib/levels";
import { useToast } from "@/hooks/use-toast";

function Avatar({ src, name, size = 'lg' }: { src?: string | null; name?: string; size?: 'sm' | 'lg' }) {
  const dim = size === 'lg' ? 'w-20 h-20 sm:w-24 sm:h-24' : 'w-10 h-10';
  const textSize = size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-base';
  const initials = name
    ? name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  if (src) {
    return (
      <img
        src={src}
        alt={name || 'Profile'}
        className={`${dim} rounded-full object-cover border-2 border-primary/30`}
      />
    );
  }

  return (
    <div className={`${dim} rounded-full bg-primary/15 border-2 border-primary/30 flex items-center justify-center flex-shrink-0`}>
      <span className={`${textSize} font-bold text-primary`}>{initials}</span>
    </div>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user, logout, isAuthenticated } = useAuth();
  const { data: userData } = useCurrentUser();
  const { data: progress, isLoading: progressLoading } = useProgress();
  const [shareOpen, setShareOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [, navigate] = useLocation();

  const { data: books } = useQuery<BookProgressType[]>({
    queryKey: ['/api/progress/books'],
    enabled: isAuthenticated,
  });

  const { data: playbackState } = useQuery<{ bookName: string; chapter: number; timeSeconds: number } | null>({
    queryKey: ['/api/progress/playback-state'],
    enabled: isAuthenticated,
  });

  const { data: journey } = useQuery<UserJourney>({
    queryKey: ['/api/progress/journey'],
    enabled: isAuthenticated,
  });

  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profiles/me'],
    enabled: isAuthenticated,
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

  const currentCycleChapters = books ? books.reduce((sum, b) => sum + b.completedChapters.length, 0) : 0;
  const currentCycleBooks = books ? books.filter(b => b.completedChapters.length >= b.totalChapters).length : 0;

  const bibleCompletions = journey?.bibleCompletions || 0;
  const totalChaptersLifetime = bibleCompletions * 1189 + currentCycleChapters;
  const totalBooksLifetime = bibleCompletions * 66 + currentCycleBooks;

  const journeyScore = journey?.journeyScore || 0;
  const activeDays = journey?.journeyDaysCompleted || 0;
  const currentStreak = journey?.currentStreak || 0;
  const bestStreak = journey?.longestStreak || 0;

  const daysOnJourney = journey?.createdAt
    ? Math.max(1, Math.floor((Date.now() - new Date(journey.createdAt).getTime()) / 86400000))
    : 0;

  const totalSeconds = progress?.totalScriptureTime || 0;
  const totalHours = Math.floor(totalSeconds / 3600);
  const totalMinutes = Math.floor((totalSeconds % 3600) / 60);
  const timeDisplay = totalHours > 0 ? `${totalHours}h ${totalMinutes}m` : `${totalMinutes}m`;

  const faithfulCtx: FaithfulServantContext = {
    bibleCompletions,
    totalHoursInWord: totalHours,
    activeDays,
    longestStreak: bestStreak,
  };
  const levelInfo = getLevelProgress(journeyScore, faithfulCtx);
  const currentBook = playbackState ? books?.find(b => b.bookName === playbackState.bookName) : null;

  const displayName = profile?.displayName || (user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '') || 'Member';
  const avatarSrc = profile?.profileImageUrl || (user as any)?.profileImageUrl || null;
  const username = profile?.username || null;
  const bio = profile?.bio || null;

  const handleShare = async () => {
    const shareText = `I am a ${levelInfo.level.name} in The Upper Room. ${journeyScore} Journey Score, ${currentStreak}-day streak. Join me: ${window.location.origin}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'My Bible Journey - The Upper Room', text: shareText, url: window.location.origin });
      } catch { setShareOpen(true); }
    } else {
      setShareOpen(true);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-6">

      {/* 1. Profile Header */}
      <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
        <CardContent className="py-5 px-5">
          <div className="flex items-start gap-4">
            <Avatar src={avatarSrc} name={displayName} size="lg" />
            <div className="flex-1 min-w-0">
              <p className="text-2xl font-display font-bold text-foreground leading-tight" data-testid="text-display-name">{displayName}</p>
              {username && (
                <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-username">@{username}</p>
              )}
              {bio && (
                <p className="text-sm text-foreground/70 mt-2 leading-relaxed" data-testid="text-bio">{bio}</p>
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
        </CardContent>
      </Card>

      {progressLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
        {/* 2. Level Section */}
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardContent className="py-5 px-5">
            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-2">
              {t('profile.yourLevel', 'Your Level')}
            </p>
            <div className="flex items-center justify-between mb-2.5">
              <p className={`text-2xl font-display font-bold ${levelInfo.level.color}`} data-testid="text-user-level">
                {levelInfo.level.name}
              </p>
              <p className="text-sm text-muted-foreground" data-testid="text-journey-score-label">
                <span className="font-bold text-foreground tabular-nums" data-testid="text-journey-score">{journeyScore.toLocaleString()}</span>
                <span className="text-xs ml-1">pts</span>
              </p>
            </div>
            <Progress value={levelInfo.progressPct} className="h-2.5" data-testid="progress-level" />
            <div className="flex items-center justify-between mt-1.5">
              {levelInfo.nextLevel ? (
                <p className="text-[10px] text-muted-foreground">
                  {journeyScore.toLocaleString()} / {levelInfo.nextLevel.minScore.toLocaleString()} pts
                  {levelInfo.nextLevel.key === 'faithfulServant' && (
                    <span className="ml-1 text-primary/60">+ faithfulness requirements</span>
                  )}
                </p>
              ) : (
                <p className="text-[10px] text-primary font-medium">{t('profile.highestLevel', 'Highest level reached. Keep walking faithfully.')}</p>
              )}
              {levelInfo.nextLevel && (
                <p className="text-[10px] text-muted-foreground">
                  {(levelInfo.nextLevel.minScore - journeyScore).toLocaleString()} pts to {levelInfo.nextLevel.name}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 3. Continue Listening */}
        {playbackState && (
          <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
            <CardContent className="py-4 px-5">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest mb-1" data-testid="text-continue-title">
                    {t('profile.continueWhereYouLeftOff', 'Continue where you left off')}
                  </p>
                  <p className="text-foreground font-semibold text-sm leading-tight truncate" data-testid="text-current-book">
                    {t(`bibleBooks.${playbackState.bookName}`, playbackState.bookName)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {t('profile.chapterXofY', 'Chapter {{current}} of {{total}}', {
                      current: playbackState.chapter,
                      total: currentBook?.totalChapters || '?',
                    })}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => navigate(`/library?book=${encodeURIComponent(playbackState.bookName)}&chapter=${playbackState.chapter}`)}
                  className="flex-shrink-0 gap-1.5"
                  data-testid="button-continue-listening"
                >
                  <Play className="w-3.5 h-3.5" />
                  {t('profile.continueListening', 'Continue')}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 4. My Progress */}
        <Card className="bg-card/70 border-primary/15 backdrop-blur-sm">
          <CardContent className="py-5 px-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-widest" data-testid="text-my-progress-label">
                {t('profile.myProgress', 'My Progress')}
              </p>
              <p className="text-[10px] text-muted-foreground/40 italic hidden sm:block" data-testid="text-consistency-motto">
                {t('profile.consistencyMotto', 'Consistency over intensity.')}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="py-2" data-testid="stat-time-with-god">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{timeDisplay}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.timeWithGod', 'Time with God')}</p>
              </div>
              <div className="py-2" data-testid="stat-active-days">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Target className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{activeDays}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.activeDays', 'Active days')}</p>
              </div>
              <div className="py-2" data-testid="stat-days-on-journey">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Calendar className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{daysOnJourney}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.daysOnJourney', 'Days on journey')}</p>
              </div>
              <div className="py-2" data-testid="stat-current-streak">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Flame className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{currentStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentStreak', 'Current streak')}</p>
              </div>
              <div className="py-2" data-testid="stat-best-streak">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Star className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{bestStreak}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.bestStreak', 'Best streak')}</p>
              </div>
              <div className="py-2" data-testid="stat-bible-completed">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <Trophy className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{bibleCompletions}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.bibleCycles', 'Bible cycles')}</p>
              </div>
              <div className="py-2" data-testid="stat-chapters-completed">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <BookOpen className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{totalChaptersLifetime.toLocaleString()}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.chaptersCompleted', 'Chapters completed')}</p>
              </div>
              <div className="py-2" data-testid="stat-books-completed">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">{totalBooksLifetime}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.booksCompleted', 'Books completed')}</p>
              </div>
              <div className="py-2" data-testid="stat-current-cycle">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-1">
                  <TrendingUp className="w-3.5 h-3.5 text-primary" />
                </div>
                <p className="text-lg font-display font-bold text-foreground leading-tight">
                  {currentCycleChapters}
                  <span className="text-xs font-normal text-muted-foreground"> / 1189</span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{t('profile.currentCycle', 'This cycle')}</p>
              </div>
            </div>
            <div className="flex justify-center pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                className="gap-1.5 border-primary/20 text-primary hover:bg-primary/5 text-xs"
                data-testid="button-share-journey"
              >
                <Share2 className="w-3.5 h-3.5" />
                {t('profile.shareYourJourney', 'Share your journey')}
              </Button>
            </div>
          </CardContent>
        </Card>
        </>
      )}

      {/* 5. Bottom Actions */}
      <div className="pt-2 border-t border-border/30 space-y-1">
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

      <ShareCard
        open={shareOpen}
        onOpenChange={setShareOpen}
        totalTime={progress?.totalScriptureTime || 0}
      />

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
      toast({ title: 'Profile updated' });
      onClose();
    },
    onError: () => {
      toast({ title: 'Could not save profile', variant: 'destructive' });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Please choose an image file', variant: 'destructive' });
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
      toast({ title: 'Username must be 3-30 characters: letters, numbers, underscores only', variant: 'destructive' });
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
        toast({ title: 'Photo upload failed', variant: 'destructive' });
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
  const shownName = displayName || currentDisplayName || 'Member';
  const isBusy = uploadingPhoto || saveProfileMutation.isPending;

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl max-h-[90vh] overflow-y-auto pb-safe">
        <SheetHeader className="mb-5">
          <SheetTitle className="text-lg font-display">Edit Profile</SheetTitle>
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
                {pendingFile ? 'Change photo' : 'Upload photo'}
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
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Name</label>
              <Input
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                maxLength={60}
                data-testid="input-display-name"
              />
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Username</label>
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
              <p className="text-xs text-muted-foreground mt-1">3-30 characters, letters, numbers, underscores only</p>
            </div>

            <div>
              <label className="text-sm font-medium text-foreground mb-1.5 block">Bio</label>
              <Textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="A short note about your journey..."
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
              Cancel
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
              {uploadingPhoto ? 'Uploading...' : 'Save changes'}
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
