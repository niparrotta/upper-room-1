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
        className="fixed inset-0 z-[9998] bg-black/50"
        style={{ animation: "encourage-fade-in 0.2s ease-out forwards" }}
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-hidden
      />

      <div
        className="fixed bottom-0 left-0 right-0 z-[9999]"
        style={{
          background: "hsl(var(--card) / 0.98)",
          borderTop: "1px solid hsl(var(--border) / 0.2)",
          borderRadius: "1.25rem 1.25rem 0 0",
          backdropFilter: "blur(16px)",
          animation: "encourage-sheet-up 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 1.25rem)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="w-8 h-1 rounded-full bg-border/35" />
        </div>

        <div className="px-5 pt-2 pb-3">
          <div className="flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-primary/50 flex-shrink-0" />
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              Send Encouragement
            </h3>
          </div>
          <p className="text-[11px] text-muted-foreground/60 mt-0.5 pl-5 leading-snug">
            {recipientName
              ? `Choose a message to lift ${recipientName} up`
              : "Choose a message to lift them up"}
          </p>
        </div>

        <div className="px-4 pb-2">
          <div
            className="rounded-xl overflow-hidden"
            style={{ background: "hsl(var(--muted) / 0.15)" }}
          >
            {messages.map((msg, i) => (
              <button
                key={msg}
                onClick={() => { if (!isPending) onSelect(msg); }}
                disabled={isPending}
                className={`w-full text-left px-4 py-2.5 text-sm text-foreground/80 font-medium transition-colors duration-100 disabled:opacity-50 active:bg-primary/10 active:text-primary ${
                  i < messages.length - 1
                    ? "border-b"
                    : ""
                }`}
                style={
                  i < messages.length - 1
                    ? { borderBottomColor: "hsl(var(--border) / 0.15)" }
                    : undefined
                }
                data-testid={`button-msg-${msg.replace(/\s+/g, "-").toLowerCase()}`}
              >
                {isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin inline mr-2 opacity-50" />
                ) : null}
                {msg}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
