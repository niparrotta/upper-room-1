import { Link, useLocation } from "wouter";
import { User, LogOut, Settings, Play, Library, Shield, CalendarDays, Info, LogIn, Trophy } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { getLoginUrl } from "@/lib/auth-utils";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export function Navigation() {
  const [location] = useLocation();
  const { user, logout, isAuthenticated } = useAuth();
  const { t } = useTranslation();

  const navLinks = [
    { href: "/", label: t('nav.todaysReading'), icon: Play },
    { href: "/walks", label: t('nav.walks', 'Walks'), icon: CalendarDays },
    { href: "/library", label: t('nav.audioBible'), icon: Library },
    { href: "/leaderboard", label: t('nav.community', 'Community'), icon: Trophy },
    { href: "/about", label: t('nav.aboutUs', 'About Us'), icon: Info },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <nav className="hidden md:flex flex-col w-64 border-r border-border/40 bg-sidebar backdrop-blur-xl h-screen fixed left-0 top-0 z-40" data-testid="nav-sidebar">
        <div className="p-8 pb-4">
          <div className="flex items-center gap-3 mb-8">
            <Link href="/landing" data-testid="nav-home-logo">
              <img src={logoImage} alt={t('common.appName')} className="w-10 h-10 rounded-md object-cover shadow-lg hover:scale-105 transition-transform cursor-pointer" />
            </Link>
            <div>
              <h1 className="text-lg font-bold font-display text-primary">{t('common.appName')}</h1>
              <p className="text-[10px] text-muted-foreground">{t('common.appMotto')}</p>
            </div>
          </div>
          
          <div className="space-y-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location === link.href;
              return (
                <Link key={link.href} href={link.href} className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium" 
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )} data-testid={`nav-link-${link.label.toLowerCase().replace(/\s/g, '-')}`}>
                  <Icon className={cn("w-5 h-5 transition-transform group-hover:scale-110", isActive && "animate-pulse")} />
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
                <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden">
                   {user?.profileImageUrl ? (
                     <img src={user.profileImageUrl} alt={t('profile.title')} className="w-full h-full object-cover" />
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

      {/* Mobile Top Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-sidebar border-b border-sidebar-border z-40 px-4 py-3 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Link href="/landing" data-testid="nav-mobile-logo">
              <img src={logoImage} alt={t('common.appName')} className="w-8 h-8 rounded-md object-cover shadow-md cursor-pointer" />
            </Link>
            <h1 className="text-base font-bold font-display text-primary">{t('common.appName')}</h1>
          </div>
          {isAuthenticated ? (
            <Link href="/profile" data-testid="nav-mobile-header-profile">
              <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden">
                {user?.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
            </Link>
          ) : (
            <a
              href={getLoginUrl()}
              className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
              data-testid="nav-mobile-header-signin"
            >
              {t('nav.signIn', 'Sign In')}
            </a>
          )}
        </div>
      </div>

      {/* Mobile Bottom Bar */}
      <nav 
        className="md:hidden fixed bottom-0 left-0 right-0 bg-sidebar border-t border-sidebar-border z-40 px-2 py-2 pb-safe shadow-[0_-5px_20px_-10px_rgba(0,0,0,0.3)]" 
        data-testid="nav-mobile"
      >
        <div className="flex justify-around items-center">
          <Link href="/" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-todays-reading">
            <Play className={cn("w-5 h-5", location === "/" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.todaysReading')}</span>
          </Link>

          <Link href="/library" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/library" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-audio-bible">
            <Library className={cn("w-5 h-5", location === "/library" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.audioBible')}</span>
          </Link>

          <Link href="/leaderboard" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/leaderboard" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-community">
            <Trophy className={cn("w-5 h-5", location === "/leaderboard" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.community', 'Community')}</span>
          </Link>

          <Link href="/walks" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/walks" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-walks">
            <CalendarDays className={cn("w-5 h-5", location === "/walks" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.walks', 'Walks')}</span>
          </Link>

          <Link href="/about" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/about" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-about">
            <Info className="w-5 h-5" />
            <span className="text-[9px] font-medium">{t('nav.aboutUs', 'About Us')}</span>
          </Link>

          {isAuthenticated ? (
            <Link href="/profile" className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
              location === "/profile" ? "text-primary" : "text-muted-foreground"
            )} data-testid="nav-mobile-profile">
              <div className="w-5 h-5 rounded-full overflow-hidden flex items-center justify-center">
                {user?.profileImageUrl ? (
                  <img src={user.profileImageUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-5 h-5" />
                )}
              </div>
              <span className="text-[9px] font-medium">{t('profile.title')}</span>
            </Link>
          ) : (
            <a href={getLoginUrl()} className="flex flex-col items-center gap-1 p-2 rounded-lg transition-colors text-primary" data-testid="nav-mobile-signin">
              <LogIn className="w-5 h-5" />
              <span className="text-[9px] font-medium">{t('nav.signIn', 'Sign In')}</span>
            </a>
          )}
        </div>
      </nav>
    </>
  );
}
