import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useListeningSession } from "@/contexts/ListeningSessionContext";
import { Radio, Loader2, ArrowRight } from "lucide-react";
import { APP_LOGO } from "@/lib/logo";
import { ENABLE_ROOMS } from "@/lib/featureFlags";

export default function Join() {
  const params = useParams<{ code?: string }>();
  const [, navigate] = useLocation();
  const { joinSession, code: activeCode, role } = useListeningSession();
  const [inputCode, setInputCode] = useState(params.code?.toUpperCase() || '');
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoJoining, setAutoJoining] = useState(!!params.code);

  useEffect(() => {
    if (!ENABLE_ROOMS) { navigate('/'); return; }
    if (role === 'participant' && activeCode) navigate('/');
  }, [role, activeCode, navigate]);

  useEffect(() => {
    if (!ENABLE_ROOMS) return;
    if (params.code && !isJoining && !activeCode) {
      handleJoin(params.code.toUpperCase());
    }
  }, []);

  if (!ENABLE_ROOMS) return null;

  const handleJoin = async (codeToJoin?: string) => {
    const code = (codeToJoin || inputCode).toUpperCase().trim();
    if (!code || code.length !== 6) {
      setError('Please enter a valid 6-character code.');
      setAutoJoining(false);
      return;
    }
    setIsJoining(true);
    setError(null);
    const success = await joinSession(code);
    setIsJoining(false);
    setAutoJoining(false);
    if (success) {
      navigate('/');
    } else {
      setError('Room not found or expired. Check the code and try again.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6"
      style={{ background: 'hsl(220 35% 9%)' }}
    >
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <img src={APP_LOGO} alt="The Upper Room" className="h-14 mb-4 opacity-90" />
          <div className="flex items-center gap-2 mb-2">
            <Radio className="w-5 h-5 text-primary" />
            <h1 className="text-xl font-bold text-foreground">Join a Room</h1>
          </div>
          <p className="text-sm text-muted-foreground text-center">
            Enter a room code to listen to scripture together.
          </p>
        </div>

        {autoJoining ? (
          <div className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <p className="text-sm text-muted-foreground">Joining room...</p>
          </div>
        ) : (
          <div className="bg-card/60 border border-border/40 rounded-2xl p-5 shadow-xl"
            style={{ background: 'hsl(220 35% 13%)' }}
          >
            <label className="block text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              Room Code
            </label>
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              onKeyDown={(e) => { if (e.key === 'Enter') handleJoin(); }}
              placeholder="A7K3R2"
              maxLength={6}
              className="w-full text-center text-3xl font-mono font-bold tracking-[0.25em] bg-muted/20 border border-border/40 rounded-xl px-4 py-4 text-primary placeholder:text-muted-foreground/30 focus:outline-none focus:border-primary/60 focus:ring-1 focus:ring-primary/30 transition-all mb-4"
              data-testid="input-join-code"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
            />

            {error && (
              <p className="text-sm text-red-400 text-center mb-3">{error}</p>
            )}

            <button
              onClick={() => handleJoin()}
              disabled={isJoining || inputCode.length !== 6}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              data-testid="button-join-session"
            >
              {isJoining
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Joining...</>
                : <><ArrowRight className="w-4 h-4" /> Join Room</>
              }
            </button>
          </div>
        )}

        <button
          onClick={() => navigate('/')}
          className="mt-6 w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          Back to home
        </button>
      </div>
    </div>
  );
}
