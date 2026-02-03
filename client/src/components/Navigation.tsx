import { Link, useLocation } from "wouter";
import { BookOpen, User, LogOut, Settings, Play, Library, BookMarked, Shield, FlaskConical, Sparkles } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export function Navigation() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const { t } = useTranslation();

  const navLinks = [
    { href: "/", label: t('nav.todaysReading'), icon: Play },
    { href: "/meditations", label: t('nav.meditations', 'Meditations'), icon: Sparkles },
    { href: "/library", label: t('nav.audioBible'), icon: Library },
    { href: "/reading-library", label: t('nav.digitalBible'), icon: BookMarked },
    { href: "/test-page", label: "Test Page", icon: FlaskConical },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <nav className="hidden md:flex flex-col w-64 border-r border-border/40 bg-sidebar backdrop-blur-xl h-screen fixed left-0 top-0 z-40" data-testid="nav-sidebar">
        <div className="p-8 pb-4">
          <Link href="/" className="flex items-center gap-3 mb-8 group cursor-pointer" data-testid="nav-home-logo">
            <img src={logoImage} alt={t('common.appName')} className="w-10 h-10 rounded-md object-cover shadow-lg group-hover:scale-105 transition-transform" />
            <div>
              <h1 className="text-lg font-bold font-display text-primary group-hover:text-primary/80 transition-colors">{t('common.appName')}</h1>
              <p className="text-[10px] text-muted-foreground">{t('common.appMotto')}</p>
            </div>
          </Link>
          
          {/* Navigation Links */}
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

        {/* Bottom Menu - Profile & Settings */}
        <div className="mt-auto p-6 border-t border-sidebar-border space-y-1">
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
        </div>
      </nav>

      {/* Mobile Bottom Bar - height defined by --mobile-nav-height CSS variable (~56px) */}
      <nav 
        className="md:hidden fixed bottom-0 left-0 right-0 bg-sidebar border-t border-sidebar-border z-40 px-2 py-2 pb-safe shadow-[0_-5px_20px_-10px_rgba(0,0,0,0.3)]" 
        data-testid="nav-mobile"
      >
        <div className="flex justify-around items-center">
          {/* Today's Reading */}
          <Link href="/" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-todays-reading">
            <Play className={cn("w-5 h-5", location === "/" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.todaysReading')}</span>
          </Link>

          {/* Meditations */}
          <Link href="/meditations" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/meditations" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-meditations">
            <Sparkles className={cn("w-5 h-5", location === "/meditations" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.meditations', 'Meditations')}</span>
          </Link>

          {/* Audio Bible */}
          <Link href="/library" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/library" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-audio-bible">
            <Library className={cn("w-5 h-5", location === "/library" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.audioBible')}</span>
          </Link>

          {/* Digital Bible */}
          <Link href="/reading-library" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/reading-library" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-digital-bible">
            <BookMarked className={cn("w-5 h-5", location === "/reading-library" && "fill-current")} />
            <span className="text-[9px] font-medium">{t('nav.digitalBible')}</span>
          </Link>

          {/* Settings */}
          <Link href="/settings" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/settings" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-settings">
            <Settings className="w-5 h-5" />
            <span className="text-[9px] font-medium">{t('settings.title')}</span>
          </Link>

          {/* Profile - show if not admin */}
          {!user?.isAdmin && (
            <Link href="/profile" className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
              location === "/profile" ? "text-primary" : "text-muted-foreground"
            )} data-testid="nav-mobile-profile">
              <User className="w-5 h-5" />
              <span className="text-[9px] font-medium">{t('profile.title')}</span>
            </Link>
          )}

          {/* Admin - show only for admins */}
          {user?.isAdmin && (
            <Link href="/admin" className={cn(
              "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
              location === "/admin" || location.startsWith("/admin/") ? "text-primary" : "text-muted-foreground"
            )} data-testid="nav-mobile-admin">
              <Shield className={cn("w-5 h-5", (location === "/admin" || location.startsWith("/admin/")) && "fill-current")} />
              <span className="text-[9px] font-medium">{t('nav.admin', 'Admin')}</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  );
}
