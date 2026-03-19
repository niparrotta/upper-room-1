import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Heart, Loader2 } from "lucide-react";

interface EncourageSheetProps {
  messages: string[];
  onSelect: (msg: string) => void;
  onClose: () => void;
  isPending: boolean;
  recipientName?: string;
}

export function EncourageSheet({
  messages,
  onSelect,
  onClose,
  isPending,
  recipientName,
}: EncourageSheetProps) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[9998] bg-black/55"
        style={{ animation: "encourage-fade-in 0.22s ease-out forwards" }}
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-hidden
      />

      <div
        className="fixed bottom-0 left-0 right-0 z-[9999]"
        style={{
          background: "hsl(var(--card) / 0.97)",
          borderTop: "1px solid hsl(var(--border) / 0.25)",
          borderRadius: "1.5rem 1.5rem 0 0",
          backdropFilter: "blur(12px)",
          animation: "encourage-sheet-up 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 1.5rem)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-9 h-1 rounded-full bg-border/40" />
        </div>

        <div className="px-5 pt-1 pb-2">
          <div className="flex items-center gap-2 mb-0.5">
            <Heart className="w-4 h-4 text-primary/60 flex-shrink-0" />
            <h3 className="text-base font-semibold text-foreground">
              Send Encouragement
            </h3>
          </div>
          <p className="text-xs text-muted-foreground pl-6">
            {recipientName
              ? `Choose a message to lift ${recipientName} up`
              : "Choose a message to lift them up"}
          </p>
        </div>

        <div className="px-4 pb-2 space-y-1">
          {messages.map((msg) => (
            <button
              key={msg}
              onClick={() => { if (!isPending) onSelect(msg); }}
              disabled={isPending}
              className="w-full text-left px-4 py-3.5 rounded-xl text-sm font-medium text-foreground/85 transition-all duration-150 disabled:opacity-50 active:text-primary active:bg-primary/15"
              style={{ background: "hsl(var(--muted) / 0.2)" }}
              data-testid={`button-msg-${msg.replace(/\s+/g, "-").toLowerCase()}`}
            >
              {isPending ? (
                <Loader2 className="w-3 h-3 animate-spin inline mr-2 opacity-60" />
              ) : null}
              {msg}
            </button>
          ))}
        </div>
      </div>
    </>,
    document.body
  );
}
