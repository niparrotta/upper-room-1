import { useAuth } from "@/hooks/use-auth";
import { User, Mail, Crown, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

export default function Profile() {
  const { user, logout } = useAuth();

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-display font-bold text-primary mb-8">Profile</h1>

      <Card className="bg-card border-border mb-6">
        <CardHeader className="flex flex-row items-center gap-4 pb-4">
          <div className="w-20 h-20 rounded-full bg-sidebar-accent flex items-center justify-center overflow-hidden border-2 border-primary/30">
            {user?.profileImageUrl ? (
              <img src={user.profileImageUrl} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="w-10 h-10 text-muted-foreground" />
            )}
          </div>
          <div>
            <CardTitle className="text-2xl text-foreground">
              {user?.firstName} {user?.lastName}
            </CardTitle>
            <p className="text-muted-foreground flex items-center gap-2 mt-1">
              <Mail className="w-4 h-4" />
              {user?.email || 'No email'}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3 p-4 bg-sidebar-accent/50 rounded-xl">
            <Crown className="w-6 h-6 text-primary" />
            <div>
              <p className="font-medium text-foreground">Free Plan</p>
              <p className="text-sm text-muted-foreground">Upgrade to unlock all features</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-border mb-6">
        <CardHeader>
          <CardTitle className="text-lg text-foreground">About The Upper Room</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <img src={logoImage} alt="The Upper Room" className="w-16 h-16 rounded-lg object-cover" />
          <div>
            <p className="font-display text-primary font-bold">Jack of All, Master of One</p>
            <p className="text-sm text-muted-foreground mt-1">
              Daily scriptures and AI-powered meditations for your spiritual journey.
            </p>
          </div>
        </CardContent>
      </Card>

      <Button 
        variant="outline" 
        className="w-full border-destructive/30 text-destructive hover:bg-destructive/10"
        onClick={() => logout()}
        data-testid="button-profile-logout"
      >
        <LogOut className="w-4 h-4 mr-2" />
        Sign Out
      </Button>
    </div>
  );
}
