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
import { Trophy, Clock, BookOpen, User, Settings, Loader2, Eye, EyeOff } from "lucide-react";
import type { LeaderboardEntry } from "@shared/schema";

function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function getRankLabel(index: number): string {
  return `#${index + 1}`;
}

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
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-primary flex items-center gap-2" data-testid="text-leaderboard-title">
            <Trophy className="w-7 h-7" />
            {t('leaderboard.title', 'Community Leaderboard')}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('leaderboard.subtitle', 'See who\'s been spending time with Father')}
          </p>
        </div>
        {isAuthenticated && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenSettings}
            data-testid="button-leaderboard-settings"
          >
            <Settings className="w-4 h-4 mr-1" />
            {t('leaderboard.mySettings', 'My Settings')}
          </Button>
        )}
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <Card className="bg-card border-border border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('leaderboard.settingsTitle', 'Your Leaderboard Settings')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="display-name">{t('leaderboard.displayName', 'Display Name')}</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name on the leaderboard"
                data-testid="input-display-name"
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-muted-foreground" />
                <Label htmlFor="anonymous">{t('leaderboard.stayAnonymous', 'Stay Anonymous')}</Label>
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
                <Label htmlFor="show">{t('leaderboard.showOnBoard', 'Show on Leaderboard')}</Label>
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
                {updateSettings.isPending ? "Saving..." : t('leaderboard.save', 'Save')}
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
          <CardContent className="p-5 text-center">
            <p className="text-sm text-foreground mb-3">
              {t('leaderboard.joinPrompt', 'Sign in to track your time and appear on the leaderboard!')}
            </p>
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
              {t('leaderboard.empty', 'No one on the leaderboard yet')}
            </p>
            <p className="text-sm text-muted-foreground">
              {t('leaderboard.emptyDesc', 'Start listening to Scripture and be the first to join!')}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {entries.map((entry, index) => {
            const totalTime = entry.totalScriptureTime + entry.totalMeditationTime;
            return (
              <Card
                key={entry.userId}
                className={`bg-card border-border ${index < 3 ? 'border-primary/30' : ''}`}
                data-testid={`card-leaderboard-${index}`}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className={`text-lg font-bold w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${index < 3 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                    {getRankLabel(index)}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-foreground truncate" data-testid={`text-leaderboard-name-${index}`}>
                      {entry.displayName}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        {formatTime(entry.totalScriptureTime)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(entry.totalMeditationTime)}
                      </span>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-lg font-bold text-primary" data-testid={`text-leaderboard-time-${index}`}>
                      {formatTime(totalTime)}
                    </p>
                    <p className="text-xs text-muted-foreground">total</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
