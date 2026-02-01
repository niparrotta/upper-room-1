import { Link, useLocation } from "wouter";
import { BookOpen, Sparkles, User, LogOut, Settings } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export function Navigation() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const mainLinks = [
    { href: "/", label: "Daily Scripture", icon: BookOpen },
    { href: "/meditations", label: "Meditations", icon: Sparkles },
  ];

  return (
    <>
      {/* Desktop Sidebar */}
      <nav className="hidden md:flex flex-col w-64 border-r border-border/40 bg-sidebar backdrop-blur-xl h-screen fixed left-0 top-0 z-40" data-testid="nav-sidebar">
        <div className="p-8 pb-4">
          <div className="flex items-center gap-3 mb-10">
            <img src={logoImage} alt="The Upper Room" className="w-10 h-10 rounded-md object-cover shadow-lg" />
            <div>
              <h1 className="text-lg font-bold font-display text-primary">The Upper Room</h1>
              <p className="text-[10px] text-muted-foreground">Jack of All, Master of One</p>
            </div>
          </div>
          
          <div className="space-y-2">
            {mainLinks.map((link) => {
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

        {/* Bottom Menu - Profile */}
        <div className="mt-auto p-6 border-t border-sidebar-border">
          <Link href="/profile" className={cn(
            "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 mb-2",
            location === "/profile" 
              ? "bg-primary text-primary-foreground shadow-md shadow-primary/20 font-medium" 
              : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          )} data-testid="nav-link-profile">
            <div className="w-8 h-8 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden">
               {user?.profileImageUrl ? (
                 <img src={user.profileImageUrl} alt="Profile" className="w-full h-full object-cover" />
               ) : (
                 <User className="w-4 h-4 text-muted-foreground" />
               )}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">{user?.firstName || 'Profile'}</p>
            </div>
          </Link>
          <button 
            onClick={() => logout()}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
            data-testid="button-logout"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-sidebar border-t border-sidebar-border z-40 px-6 py-3 pb-safe shadow-[0_-5px_20px_-10px_rgba(0,0,0,0.3)]" data-testid="nav-mobile">
        <div className="flex justify-around items-center">
          {/* Profile */}
          <Link href="/profile" className={cn(
            "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
            location === "/profile" ? "text-primary" : "text-muted-foreground"
          )} data-testid="nav-mobile-profile">
            <User className="w-6 h-6" />
            <span className="text-[10px] font-medium">Profile</span>
          </Link>

          {/* Main Links */}
          {mainLinks.map((link) => {
            const Icon = link.icon;
            const isActive = location === link.href;
            return (
              <Link key={link.href} href={link.href} className={cn(
                "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
                isActive ? "text-primary" : "text-muted-foreground"
              )} data-testid={`nav-mobile-${link.label.toLowerCase().replace(/\s/g, '-')}`}>
                <Icon className={cn("w-6 h-6", isActive && "fill-current")} />
                <span className="text-[10px] font-medium">{link.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
