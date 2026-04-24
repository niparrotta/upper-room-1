import { useEffect } from "react";
import { createPortal } from "react-dom";
import { Heart, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";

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
  const { t } = useTranslation();

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[99998] bg-black/50"
        style={{ animation: "encourage-fade-in 0.2s ease-out forwards" }}
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        onPointerDown={(e) => e.stopPropagation()}
        aria-hidden
      />

      <div
        className="fixed bottom-0 left-0 right-0 z-[99999]"
        style={{
          background: "hsl(var(--card) / 0.98)",
          borderTop: "1px solid hsl(var(--border) / 0.18)",
          borderRadius: "1.25rem 1.25rem 0 0",
          backdropFilter: "blur(16px)",
          animation: "encourage-sheet-up 0.26s cubic-bezier(0.16, 1, 0.3, 1) forwards",
          paddingBottom: "max(env(safe-area-inset-bottom, 0px), 1rem)",
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2 pb-1">
          <div className="w-8 h-[3px] rounded-full bg-border/30" />
        </div>

        <div className="px-5 pt-1.5 pb-2">
          <div className="flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-primary/45 flex-shrink-0" />
            <h3 className="text-sm font-semibold text-foreground leading-tight">
              {t('friends.sendEncouragement', 'Send Encouragement')}
            </h3>
          </div>
          <p className="text-[11px] text-muted-foreground/50 mt-0.5 pl-5 leading-snug">
            {recipientName
              ? t('friends.chooseMessageFor', 'Choose a message to lift {{name}} up', { name: recipientName })
              : t('friends.chooseMessage', 'Choose a message to lift them up')}
          </p>
        </div>

        <div className="px-4 pb-1">
          {messages.map((msg, i) => (
            <button
              key={msg}
              onClick={() => { if (!isPending) onSelect(msg); }}
              disabled={isPending}
              className={`w-full text-left px-3 py-2 text-sm text-foreground/75 transition-colors duration-100 disabled:opacity-50 active:bg-primary/10 active:text-primary/90 rounded-lg ${
                i < messages.length - 1 ? "border-b" : ""
              }`}
              style={
                i < messages.length - 1
                  ? { borderBottomColor: "hsl(var(--border) / 0.1)" }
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
    </>,
    document.body
  );
}
