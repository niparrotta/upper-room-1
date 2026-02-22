import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Trophy, BookOpen, User, Settings, Loader2, Eye, EyeOff, Crown } from "lucide-react";
import type { LeaderboardEntry } from "@shared/schema";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

const rankColors = [
  "bg-yellow-500 text-white",
  "bg-gray-400 text-white",
  "bg-amber-600 text-white",
];

export default function Leaderboard() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuth();
  const [showSettings, setShowSettings] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(true);

  const { data: entries, isLoading } = useQuery<LeaderboardEntry[]>({
    queryKey: ["/api/leaderboard"],
  });

  const { data: mySettings } = useQuery({
    queryKey: ["/api/leaderboard/settings"],
    enabled: isAuthenticated,
  });

  const updateSettings = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/leaderboard/settings", {
        displayName,
        isAnonymous,
        showOnLeaderboard,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leaderboard/settings"] });
      setShowSettings(false);
    },
  });

  const handleOpenSettings = () => {
    if (mySettings) {
      setDisplayName((mySettings as any).displayName || "");
      setIsAnonymous((mySettings as any).isAnonymous || false);
      setShowOnLeaderboard((mySettings as any).showOnLeaderboard ?? true);
    }
    setShowSettings(true);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            <Trophy className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-community-title">
              {t('community.title', 'Community')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('community.subtitle', 'See who\'s been spending time with FATHER')}
            </p>
          </div>
        </div>
        {isAuthenticated && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenSettings}
            data-testid="button-leaderboard-settings"
          >
            <Settings className="w-4 h-4 mr-1" />
            {t('community.mySettings', 'My Settings')}
          </Button>
        )}
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <Card className="bg-card border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('community.settingsTitle', 'Your Community Settings')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="display-name">{t('community.displayName', 'Display Name')}</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name in the community"
                data-testid="input-display-name"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-muted-foreground" />
                <Label htmlFor="anonymous">{t('community.stayAnonymous', 'Stay Anonymous')}</Label>
              </div>
              <Switch
                id="anonymous"
                checked={isAnonymous}
                onCheckedChange={setIsAnonymous}
                data-testid="switch-anonymous"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-muted-foreground" />
                <Label htmlFor="show">{t('community.showOnBoard', 'Show in Community')}</Label>
              </div>
              <Switch
                id="show"
                checked={showOnLeaderboard}
                onCheckedChange={setShowOnLeaderboard}
                data-testid="switch-show-leaderboard"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => updateSettings.mutate()}
                disabled={updateSettings.isPending}
                data-testid="button-save-settings"
              >
                {updateSettings.isPending ? "Saving..." : t('community.save', 'Save')}
              </Button>
              <Button variant="outline" onClick={() => setShowSettings(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Join Prompt for non-authenticated */}
      {!isAuthenticated && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <p className="text-sm text-foreground font-medium">
                {t('community.joinPrompt', 'Sign in to track your time and appear in the community!')}
              </p>
            </div>
            <a href="/api/login">
              <Button size="sm" data-testid="button-signin-leaderboard">
                {t('nav.signIn', 'Sign In')}
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      {/* Leaderboard List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !entries || entries.length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="p-8 text-center">
            <Trophy className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground font-medium mb-2">
              {t('community.empty', 'No one in the community yet')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('community.emptyDesc', 'Start listening to Scripture and be the first to join!')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, index) => {
            const totalTime = entry.totalScriptureTime;
            const isTop3 = index < 3;
            return (
              <Card
                key={entry.userId}
                className={`bg-card border-border ${isTop3 ? 'border-primary/30' : ''}`}
                data-testid={`card-leaderboard-${index}`}
              >
                <CardContent className="p-4 flex items-center gap-3 sm:gap-4">
                  <div className={`text-sm font-bold w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 ${isTop3 ? rankColors[index] : 'bg-muted text-muted-foreground'}`}>
                    {index === 0 ? <Crown className="w-4 h-4" /> : `#${index + 1}`}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate text-sm" data-testid={`text-leaderboard-name-${index}`}>
                      {entry.displayName}
                    </p>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                      <BookOpen className="w-3 h-3" />
                      <span>{formatTime(entry.totalScriptureTime)} listening</span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className={`text-base font-bold ${isTop3 ? 'text-primary' : 'text-foreground'}`} data-testid={`text-leaderboard-time-${index}`}>
                      {formatTime(totalTime)}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <div className="text-center py-4 mt-4">
        <p className="text-sm text-primary/80 font-semibold tracking-wide" data-testid="text-hashtags-leaderboard">
          #FatherFirst #TheUpperRoom #UpperRoomCommunity
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {t('share.hashtagReminderListening', 'Share your listening time with these hashtags')}
        </p>
      </div>
    </div>
  );
}
