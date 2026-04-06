import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

interface OnboardingProps {
  onComplete?: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: Record<string, any>) =>
      apiRequest("PATCH", "/api/user/settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/settings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      try {
        if (typeof (window as any).fbq === 'function') {
          (window as any).fbq('track', 'CompleteRegistration');
        }
      } catch {}
      if (onComplete) {
        onComplete();
      } else {
        setLocation("/");
      }
    },
  });

  const complete = () => {
    saveSettingsMutation.mutate({ planType: "community", onboardingComplete: true });
  };

  useEffect(() => {
    complete();
  }, []);

  if (saveSettingsMutation.isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-muted-foreground text-sm">Something went wrong. Please try again.</p>
        <Button onClick={complete} data-testid="button-retry-onboarding">
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center">
      <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="spinner-onboarding" />
    </div>
  );
}
