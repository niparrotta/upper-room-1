import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Users, BookOpen } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";
import logoImage from "@assets/Screenshot_2026-02-01_at_10.32.03_AM_1769959960626.png";

interface OnboardingProps {
  onComplete?: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [planType, setPlanType] = useState<'community' | 'personal'>('community');

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: { planType: string; onboardingComplete: boolean }) => {
      return apiRequest("PATCH", "/api/user/settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/settings"] });
      if (onComplete) {
        onComplete();
      } else {
        setLocation('/');
      }
    }
  });

  const handleContinue = () => {
    saveSettingsMutation.mutate({ planType, onboardingComplete: true });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-sm w-full space-y-8">
        <div className="text-center">
          <img
            src={logoImage}
            alt="The Upper Room"
            className="w-14 h-14 mx-auto rounded-2xl shadow-lg mb-7"
            data-testid="img-onboarding-logo"
          />
          <h1 className="text-2xl font-display font-bold text-foreground" data-testid="text-choose-path">
            Choose your path
          </h1>
        </div>

        <div className="space-y-3">
          <button
            className={`w-full text-left p-5 rounded-2xl border-2 transition-all ${
              planType === 'community'
                ? 'border-primary bg-primary/10'
                : 'border-border bg-card/50 hover:border-muted-foreground/30'
            }`}
            onClick={() => setPlanType('community')}
            data-testid="card-community-path"
          >
            <div className="flex items-start gap-4">
              <div className={`p-2 rounded-xl transition-colors ${planType === 'community' ? 'bg-primary/20' : 'bg-muted'}`}>
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Walk together daily</p>
                <p className="text-sm text-muted-foreground mt-0.5">Stay consistent in the Word with others</p>
              </div>
            </div>
          </button>

          <button
            className={`w-full text-left p-5 rounded-2xl border-2 transition-all ${
              planType === 'personal'
                ? 'border-primary bg-primary/10'
                : 'border-border bg-card/50 hover:border-muted-foreground/30'
            }`}
            onClick={() => setPlanType('personal')}
            data-testid="card-custom-path"
          >
            <div className="flex items-start gap-4">
              <div className={`p-2 rounded-xl transition-colors ${planType === 'personal' ? 'bg-primary/20' : 'bg-muted'}`}>
                <BookOpen className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-foreground">Walk at your own pace</p>
                <p className="text-sm text-muted-foreground mt-0.5">Move through the Word freely</p>
              </div>
            </div>
          </button>
        </div>

        <Button
          onClick={handleContinue}
          className="w-full h-12 text-base font-semibold rounded-2xl"
          disabled={saveSettingsMutation.isPending}
          data-testid="button-continue-onboarding"
        >
          {saveSettingsMutation.isPending ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            "Continue"
          )}
        </Button>
      </div>
    </div>
  );
}
