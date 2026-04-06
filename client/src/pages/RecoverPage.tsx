import { useEffect } from "react";
import { useLocation } from "wouter";
import { Loader2 } from "lucide-react";
import { APP_LOGO } from "@/lib/logo";

export default function RecoverPage() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");

    if (!token) {
      navigate("/start?recovery=invalid");
      return;
    }

    window.location.href = `/api/auth/recovery/validate?token=${encodeURIComponent(token)}`;
  }, [navigate]);

  return (
    <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center px-6">
      <img src={APP_LOGO} alt="The Upper Room" className="w-16 h-16 rounded-2xl mb-6 object-cover" />
      <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
      <p className="text-foreground/60 text-sm">Verifying your sign-in link...</p>
    </div>
  );
}
