import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { APP_LOGO } from "@/lib/logo";
import bgStars from "@assets/bible-stars.jpg";
import { queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";

export default function SetPasswordPage() {
  const [, navigate] = useLocation();
  const { isAuthenticated, isLoading } = useAuth();

  const { data: recoveryStatus, isLoading: statusLoading } = useQuery<{ inRecovery: boolean }>({
    queryKey: ["/api/auth/recovery/status"],
    enabled: isAuthenticated,
    retry: false,
  });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async () => {
    setError(null);

    if (!password || password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/recovery/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        setDone(true);
        await queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
        setTimeout(() => navigate("/"), 2000);
        return;
      }

      const data = await res.json().catch(() => ({}));
      setError(data.error || "Something went wrong. Please try again.");
    } catch {
      setError("Could not connect. Please check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  if (isLoading || (isAuthenticated && statusLoading)) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center px-6 text-center">
        <img src={APP_LOGO} alt="The Upper Room" className="w-16 h-16 rounded-2xl mb-6 object-cover" />
        <p className="text-foreground/60 text-sm mb-4">
          Your session has expired. Please use the sign-in link from your email again.
        </p>
        <Button onClick={() => navigate("/start")} variant="outline" className="border-primary/20">
          Back to Sign In
        </Button>
      </div>
    );
  }

  if (isAuthenticated && recoveryStatus && !recoveryStatus.inRecovery) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center px-6 text-center">
        <img src={APP_LOGO} alt="The Upper Room" className="w-16 h-16 rounded-2xl mb-6 object-cover" />
        <p className="text-foreground/60 text-sm mb-4">
          No active recovery session found. Please use a valid sign-in link from your email.
        </p>
        <Button onClick={() => navigate("/start")} variant="outline" className="border-primary/20">
          Back to Sign In
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-foreground flex flex-col items-center justify-center overflow-hidden px-6 relative">
      <div
        className="fixed inset-0 -z-10"
        style={{
          backgroundImage: `url(${bgStars})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div
        className="fixed inset-0 -z-10"
        style={{
          background: "linear-gradient(to bottom, hsl(220 35% 6% / 0.35) 0%, hsl(220 35% 10% / 0.28) 100%)",
        }}
      />

      <div className="w-full max-w-xs flex flex-col items-center relative z-10">
        <div className="relative inline-block mb-6">
          <div className="absolute -inset-5 bg-primary/10 rounded-[2rem] blur-2xl" />
          <div className="absolute -inset-1.5 rounded-3xl bg-card/20 backdrop-blur-sm border border-primary/10" />
          <img
            src={APP_LOGO}
            alt="The Upper Room"
            className="relative w-20 h-20 rounded-2xl shadow-2xl object-cover ring-1 ring-primary/25"
          />
        </div>

        <h1 className="text-2xl font-display font-bold text-primary mb-2 tracking-wide text-center">
          Set Your Password
        </h1>
        <p className="text-sm text-foreground/55 mb-8 text-center leading-relaxed">
          Create a password so you can sign in with email next time.
        </p>

        {done ? (
          <div className="w-full space-y-4 text-center">
            <div className="flex flex-col items-center gap-3">
              <CheckCircle2 className="w-12 h-12 text-green-400" />
              <p className="text-foreground/80 font-medium">Password saved!</p>
              <p className="text-foreground/50 text-sm">Redirecting you to the app...</p>
            </div>
          </div>
        ) : (
          <div className="w-full space-y-3">
            <Input
              type="password"
              placeholder="New password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
              data-testid="input-new-password"
              autoComplete="new-password"
            />

            <Input
              type="password"
              placeholder="Confirm password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="bg-card/40 border-primary/20 text-foreground placeholder:text-foreground/40"
              data-testid="input-confirm-password"
              autoComplete="new-password"
              onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }}
            />

            {error && (
              <div
                className="flex items-start gap-2 rounded-lg px-3 py-2.5 text-xs"
                style={{ background: "hsl(var(--destructive) / 0.12)", color: "hsl(var(--destructive))" }}
                data-testid="text-set-password-error"
              >
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              onClick={handleSubmit}
              disabled={loading}
              className="w-full py-5 text-base font-semibold rounded-2xl shadow-lg shadow-primary/25"
              size="lg"
              data-testid="button-set-password-submit"
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
              ) : (
                "Save Password & Sign In"
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
