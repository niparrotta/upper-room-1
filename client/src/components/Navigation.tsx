import { Link, useLocation } from "wouter";
import { User, LogOut, Settings, Play, Library, Shield, LogIn, Globe, Church } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import { APP_LOGO } from "@/lib/logo";
import { useQuery } from "@tanstack/react-query";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";

interface Profile {
  profileImageUrl: string | null;
  displayName: string | null;
  username: string | null;
}

interface SocialNotificationsResponse {
  notifications: unknown[];
  unreadCount: number;
}

interface VerseMessage {
  id: number;
  isRead: boolean;
}

function useCommunityUnreadCount(isAuthenticated: boolean): number {
  const { data: socialData } = useQuery<SocialNotificationsResponse>({
    queryKey: ['/api/social/notifications'],
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const { data: verseMessages } = useQuery<VerseMessage[]>({
    queryKey: ['/api/verse-messages/received'],
    enabled: isAuthenticated,
    refetchInterval: 60_000,
  });

  const unreadSocial = socialData?.unreadCount ?? 0;
  const unreadVerses = verseMessages?.filter((m) => !m.isRead).length ?? 0;
  return unreadSocial + unreadVerses;
}

export function Navigation() {
  const [location] = useLocation();
  const { user, logout, isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const { readAlongActive } = useGlobalAudio();

  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profiles/me'],
    enabled: isAuthenticated,
  });

  const communityUnread = useCommunityUnreadCount(isAuthenticated);

  const avatarSrc: string | null = profile?.profileImageUrl || (user as any)?.profileImageUrl || null;

  if (readAlongActive) return null;

  const navLinks = [
    { href: "/", label: t('nav.todaysReading'), icon: Play, badge: null as number | null },
    { href: "/library", label: t('nav.audioBible'), icon: Library, badge: null as number | null },
    { href: "/leaderboard", label: t('nav.community', 'Community'), icon: Globe, badge: communityUnread > 0 ? communityUnread : null },
    { href: "/gatherings", label: t('nav.gatherings', 'Gatherings'), icon: Church, badge: null as number | null },
  ];

  return (
    <nav className="hidden md:flex flex-col w-64 border-r border-border/40 bg-sidebar backdrop-blur-xl h-screen fixed left-0 top-0 z-40" data-testid="nav-sidebar">
      <div className="p-8 pb-4">
        <div className="flex items-center gap-3 mb-8">
          <Link href="/start" data-testid="nav-home-logo">
            <img src={APP_LOGO} alt={t('common.appName')} className="w-10 h-10 rounded-md object-cover shadow-lg hover:scale-105 transition-transform cursor-pointer" />
          </Link>
          <div>
            <h1 className="text-lg font-bold font-display text-primary">{t('common.appName')}</h1>
            <p className="text-[10px] text-muted-foreground">{t('common.appMotto')}</p>
          </div>
        </div>

        <div className="space-y-1">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = link.href === '/'
            ? location === '/'
            : location === link.href;
            return (
              <Link key={link.href} href={link.href} className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                isActive
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )} data-testid={`nav-link-${link.label.toLowerCase().replace(/\s/g, '-')}`}>
                <div className="relative">
                  <Icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", isActive && "animate-pulse")} />
                  {link.badge ? (
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full flex items-center justify-center" data-testid={`badge-${link.href.replace('/', '') || 'home'}`}>
                      {link.badge > 9 ? '9+' : link.badge}
                    </span>
                  ) : null}
                </div>
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="mt-auto p-6 border-t border-sidebar-border space-y-1">
        {isAuthenticated ? (
          <>
            <Link href="/profile" className={cn(
              "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
              location === "/profile"
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )} data-testid="nav-link-profile">
              <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden ring-1 ring-border/30 flex-shrink-0">
                {avatarSrc ? (
                  <img src={avatarSrc} alt={t('profile.title')} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <User className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-medium truncate">{user?.firstName || t('profile.title')}</p>
              </div>
            </Link>
            <Link href="/settings" className={cn(
              "flex items-center gap-3 px-4 py-2 rounded-xl transition-all duration-200",
              location === "/settings"
                ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium"
                : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            )} data-testid="nav-link-settings">
              <Settings className="w-5 h-5" />
              <span className="text-sm">{t('settings.title')}</span>
            </Link>
            {user?.isAdmin && (
              <Link href="/admin" className={cn(
                "flex items-center gap-3 px-4 py-2 rounded-xl transition-all duration-200",
                location === "/admin" || location.startsWith("/admin/")
                  ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )} data-testid="nav-link-admin">
                <Shield className="w-5 h-5" />
                <span className="text-sm">{t('nav.admin', 'Admin')}</span>
              </Link>
            )}
            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
              {t('nav.signOut')}
            </button>
          </>
        ) : (
          <a
            href={getLoginUrl()}
            className="flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            data-testid="nav-link-signin"
          >
            <LogIn className="w-5 h-5" />
            <span className="text-sm">{t('nav.signIn', 'Sign In')}</span>
          </a>
        )}
      </div>
    </nav>
  );
}

export function MobileBottomNav() {
  const [location] = useLocation();
  const { user, isAuthenticated } = useAuth();
  const { t } = useTranslation();
  const { readAlongActive } = useGlobalAudio();

  const { data: profile } = useQuery<Profile>({
    queryKey: ['/api/profiles/me'],
    enabled: isAuthenticated,
  });

  const communityUnread = useCommunityUnreadCount(isAuthenticated);

  const avatarSrc: string | null = profile?.profileImageUrl || (user as any)?.profileImageUrl || null;

  if (readAlongActive) return null;

  const tabBase = "flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[52px] py-1 rounded-lg transition-colors";

  return (
    <nav
      className="md:hidden backdrop-blur-xl"
      data-testid="nav-mobile"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 40,
        backgroundColor: 'hsl(220, 35%, 10%)',
        minHeight: 'calc(var(--mobile-nav-height, 64px) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="flex flex-nowrap items-stretch px-1 pt-1.5 pb-[max(env(safe-area-inset-bottom,0px),6px)]">
        <Link href="/" className={cn(tabBase, location === "/" ? "text-primary" : "text-muted-foreground")} data-testid="nav-mobile-todays-reading">
          <Play className={cn("w-5 h-5", location === "/" && "fill-current")} />
          <span className="text-[8px] font-medium leading-none">{t('nav.todaysReading')}</span>
        </Link>

        <Link href="/library" className={cn(tabBase, location === "/library" ? "text-primary" : "text-muted-foreground")} data-testid="nav-mobile-audio-bible">
          <Library className={cn("w-5 h-5", location === "/library" && "fill-current")} />
          <span className="text-[8px] font-medium leading-none">{t('nav.audioBible')}</span>
        </Link>

        <Link href="/leaderboard" className={cn(tabBase, location === "/leaderboard" ? "text-primary" : "text-muted-foreground")} data-testid="nav-mobile-community">
          <div className="relative">
            <Globe className="w-5 h-5" />
            {communityUnread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full flex items-center justify-center" data-testid="badge-community-mobile">
                {communityUnread > 9 ? '9+' : communityUnread}
              </span>
            )}
          </div>
          <span className="text-[8px] font-medium leading-none">{t('nav.community', 'Community')}</span>
        </Link>

        <Link href="/gatherings" className={cn(tabBase, location === "/gatherings" ? "text-primary" : "text-muted-foreground")} data-testid="nav-mobile-gatherings">
          <Church className="w-5 h-5" />
          <span className="text-[8px] font-medium leading-none">{t('nav.gatheringsShort', 'Gatherings')}</span>
        </Link>

        {isAuthenticated ? (
          <Link href="/profile" className={cn(tabBase, location === "/profile" ? "text-primary" : "text-muted-foreground")} data-testid="nav-mobile-profile">
            <div className={cn(
              "w-6 h-6 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 ring-1 transition-all",
              location === "/profile" ? "ring-primary" : "ring-border/50"
            )}>
              {avatarSrc ? (
                <img src={avatarSrc} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
            </div>
            <span className="text-[8px] font-medium leading-none">{t('profile.title')}</span>
          </Link>
        ) : (
          <a href={getLoginUrl()} className={cn(tabBase, "text-primary")} data-testid="nav-mobile-signin">
            <LogIn className="w-5 h-5" />
            <span className="text-[8px] font-medium leading-none">{t('nav.signIn', 'Sign In')}</span>
          </a>
        )}
      </div>
    </nav>
  );
}
