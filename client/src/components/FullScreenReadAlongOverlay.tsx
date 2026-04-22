import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/hooks/use-auth";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { getBookImage, getBookImagePosition } from "@/lib/bookImages";
import { SaveVerseSheet } from "@/components/SaveVerseSheet";
import { Volume2, X, LocateFixed, Play, Pause, RotateCcw, RotateCw, Loader2 } from "lucide-react";

interface FullScreenReadAlongOverlayProps {
  paragraphs: string[];
  activeIdx: number;
  bookName?: string;
  chapter?: number;
  title?: string;
  targetHighlightIdx?: number | null;
  pendingShareFriendId?: string | null;
  onClose: () => void;
  onSaveSheetClose?: () => void;
  onPlay?: () => void;
}

export function FullScreenReadAlongOverlay({
  paragraphs,
  activeIdx,
  bookName,
  chapter,
  title,
  targetHighlightIdx,
  pendingShareFriendId,
  onClose,
  onSaveSheetClose,
  onPlay,
}: FullScreenReadAlongOverlayProps) {
  const { isAuthenticated } = useAuth();
  const { isPlaying, isLoading, pause, resume, seekRelative, setSuppressMiniPlayer } = useGlobalAudio();

  const containerRef = useRef<HTMLDivElement>(null);
  const activeVerseRef = useRef<HTMLParagraphElement | null>(null);
  const firstVerseRef = useRef<HTMLParagraphElement | null>(null);
  const prevActiveIdx = useRef(-1);

  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoFollowResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [autoFollow, setAutoFollow] = useState(true);
  const [floatingButtonsVisible, setFloatingButtonsVisible] = useState(true);
  const floatingButtonsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedVerse, setSelectedVerse] = useState('');
  const [showSaveSheet, setShowSaveSheet] = useState(false);
  const wasPlayingRef = useRef(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const VERSE_HINT_KEY = 'ir_verse_hint_seen';
  const [verseHintVisible, setVerseHintVisible] = useState(false);
  const [verseHintExiting, setVerseHintExiting] = useState(false);
  const verseHintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismissVerseHint = () => {
    if (localStorage.getItem(VERSE_HINT_KEY)) return;
    localStorage.setItem(VERSE_HINT_KEY, '1');
    if (verseHintTimer.current) clearTimeout(verseHintTimer.current);
    setVerseHintExiting(true);
    setTimeout(() => {
      setVerseHintVisible(false);
      setVerseHintExiting(false);
    }, 380);
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    if (localStorage.getItem(VERSE_HINT_KEY)) return;
    const showTimer = setTimeout(() => {
      setVerseHintVisible(true);
      verseHintTimer.current = setTimeout(() => dismissVerseHint(), 3600);
    }, 1800);
    return () => {
      clearTimeout(showTimer);
      if (verseHintTimer.current) clearTimeout(verseHintTimer.current);
    };
  }, [isAuthenticated]);

  const bookImage = bookName ? getBookImage(bookName) : null;
  const bookImagePosition = bookName ? getBookImagePosition(bookName) : 'center';

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    setSuppressMiniPlayer(true);
    return () => {
      document.body.style.overflow = '';
      setSuppressMiniPlayer(false);
    };
  }, [setSuppressMiniPlayer]);

  const programmaticScrollTo = (el: HTMLElement | null, options?: ScrollIntoViewOptions) => {
    if (!el) return;
    isProgrammaticScrollRef.current = true;
    if (programmaticScrollTimerRef.current) clearTimeout(programmaticScrollTimerRef.current);
    el.scrollIntoView(options ?? { behavior: 'smooth', block: 'center' });
    programmaticScrollTimerRef.current = setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 700);
  };

  useEffect(() => {
    if (activeIdx === prevActiveIdx.current) return;
    if (activeIdx === -1) {
      activeVerseRef.current = null;
    } else if (activeVerseRef.current && autoFollow) {
      programmaticScrollTo(activeVerseRef.current, { behavior: 'smooth', block: 'center' });
    }
    prevActiveIdx.current = activeIdx;
  }, [activeIdx, autoFollow]);

  useEffect(() => {
    setAutoFollow(true);
    prevActiveIdx.current = -1;
  }, [bookName, chapter]);

  useEffect(() => {
    if (targetHighlightIdx == null) return;
    const timer = setTimeout(() => {
      const container = containerRef.current;
      const el = container
        ? (container.querySelector(`[data-verse-idx="${targetHighlightIdx}"]`) as HTMLElement | null)
        : (document.querySelector(`[data-verse-idx="${targetHighlightIdx}"]`) as HTMLElement | null);
      if (el) programmaticScrollTo(el, { behavior: 'smooth', block: 'center' });
    }, 300);
    return () => clearTimeout(timer);
  }, [targetHighlightIdx]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const showButtons = () => {
      setFloatingButtonsVisible(true);
      if (floatingButtonsTimerRef.current) clearTimeout(floatingButtonsTimerRef.current);
      floatingButtonsTimerRef.current = setTimeout(() => setFloatingButtonsVisible(false), 3000);
    };

    const onScroll = () => {
      showButtons();
      if (!isProgrammaticScrollRef.current) {
        setAutoFollow(false);
        if (autoFollowResumeTimerRef.current) clearTimeout(autoFollowResumeTimerRef.current);
        autoFollowResumeTimerRef.current = setTimeout(() => setAutoFollow(true), 3500);
      }
    };

    showButtons();
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('touchstart', showButtons, { passive: true });
    el.addEventListener('pointerdown', showButtons, { passive: true });

    return () => {
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('touchstart', showButtons);
      el.removeEventListener('pointerdown', showButtons);
      if (autoFollowResumeTimerRef.current) clearTimeout(autoFollowResumeTimerRef.current);
      if (floatingButtonsTimerRef.current) clearTimeout(floatingButtonsTimerRef.current);
    };
  }, []);

  const handleRecenter = () => {
    setAutoFollow(true);
    if (autoFollowResumeTimerRef.current) clearTimeout(autoFollowResumeTimerRef.current);
    programmaticScrollTo(activeVerseRef.current ?? firstVerseRef.current, { behavior: 'smooth', block: 'center' });
  };

  const startLongPress = (text: string) => {
    longPressTimer.current = setTimeout(() => {
      dismissVerseHint();
      if (isPlaying) {
        wasPlayingRef.current = true;
        pause();
      }
      setSelectedVerse(text);
      setShowSaveSheet(true);
    }, 500);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const displayTitle = title ?? (bookName && chapter != null ? `${bookName} ${chapter}` : '');

  return createPortal(
    <>
      <style>{`
        @keyframes verseHintIn {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes verseHintOut {
          from { opacity: 1; transform: translateY(0); }
          to   { opacity: 0; transform: translateY(3px); }
        }
        .verse-hint-enter { animation: verseHintIn 0.45s cubic-bezier(0.25,0.1,0.25,1) both; }
        .verse-hint-exit  { animation: verseHintOut 0.38s ease-in both; }
      `}</style>

      {verseHintVisible && (
        <div
          className={verseHintExiting ? 'verse-hint-exit' : 'verse-hint-enter'}
          style={{
            position: 'fixed',
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 100px)',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 400,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <div
            style={{
              background: 'rgba(10,14,24,0.86)',
              border: '1px solid rgba(212,175,55,0.22)',
              borderRadius: '100px',
              padding: '9px 18px',
              backdropFilter: 'blur(12px)',
              boxShadow: '0 4px 24px rgba(0,0,0,0.35), 0 0 16px rgba(212,175,55,0.08)',
            }}
          >
            <p style={{
              fontSize: '12px',
              letterSpacing: '0.04em',
              color: 'rgba(255,255,255,0.58)',
              fontFamily: 'var(--font-serif)',
              fontStyle: 'italic',
            }}>
              Hold to save to your Inner Room
            </p>
          </div>
        </div>
      )}

      <div
        className="fixed inset-0 flex flex-col"
        style={{
          zIndex: 200,
          width: '100vw',
          height: '100dvh',
          background: 'hsl(var(--background))',
          touchAction: 'none',
        }}
        data-testid="overlay-read-along-fullscreen"
      >
        {bookImage && (
          <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 0 }}>
            <img
              src={bookImage}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover"
              style={{
                objectPosition: bookImagePosition,
                opacity: 0.06,
                filter: 'blur(14px) saturate(0.4)',
              }}
            />
          </div>
        )}

        <div
          className="relative flex items-center justify-between px-4 flex-shrink-0"
          style={{
            zIndex: 1,
            paddingTop: 'calc(env(safe-area-inset-top, 0px) + 14px)',
            paddingBottom: '12px',
          }}
        >
          <span
            className="text-sm font-medium text-foreground/50 truncate pr-2"
            style={{ maxWidth: 'calc(100% - 44px)' }}
          >
            {displayTitle}
          </span>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full text-foreground/55 hover:text-foreground hover:bg-muted/60 active:scale-90 transition-all flex-shrink-0"
            aria-label="Close read along"
            data-testid="button-close-read-along"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          ref={containerRef}
          className="flex-1 overflow-y-auto overscroll-contain px-5"
          style={{
            zIndex: 1,
            touchAction: 'pan-y',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)',
          }}
        >
          <div>
            {paragraphs.map((paragraph, i) => {
              const isActive = i === activeIdx;
              const isHighlighted = targetHighlightIdx != null && i === targetHighlightIdx;
              return (
                <p
                  key={i}
                  data-verse-idx={i}
                  ref={el => {
                    if (isActive) activeVerseRef.current = el;
                    if (i === 0) firstVerseRef.current = el;
                  }}
                  className="leading-[1.85] mb-5 text-[16px] relative pl-5 pb-1"
                  style={{
                    color: isActive ? 'hsl(var(--primary))' : 'hsl(var(--foreground) / 0.88)',
                    WebkitUserSelect: 'none',
                    userSelect: 'none',
                    borderRadius: '8px',
                    backgroundColor: isHighlighted ? 'hsl(var(--primary) / 0.12)' : 'transparent',
                    boxShadow: isHighlighted ? '0 0 0 2px hsl(var(--primary) / 0.25), 0 0 16px hsl(var(--primary) / 0.15)' : 'none',
                    transition: 'background-color 1.5s ease, box-shadow 1.5s ease, color 0.5s',
                  }}
                  onMouseDown={() => isAuthenticated && startLongPress(paragraph)}
                  onMouseUp={cancelLongPress}
                  onMouseLeave={cancelLongPress}
                  onTouchStart={() => isAuthenticated && startLongPress(paragraph)}
                  onTouchEnd={cancelLongPress}
                  onTouchMove={cancelLongPress}
                  onContextMenu={(e) => e.preventDefault()}
                  data-testid={`text-verse-${i}`}
                >
                  {isActive && (
                    <Volume2
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: '0.55em',
                        width: '12px',
                        height: '12px',
                        color: 'hsl(var(--primary))',
                      }}
                    />
                  )}
                  {paragraph}
                  {isActive && <span key={`ul-${i}`} className="verse-active-underline" aria-hidden="true" />}
                </p>
              );
            })}
          </div>
        </div>

        <button
          onClick={handleRecenter}
          className="fixed flex items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95"
          style={{
            zIndex: 201,
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 104px)',
            right: '16px',
            width: '36px',
            height: '36px',
            background: 'hsl(var(--primary) / 0.15)',
            border: '1px solid hsl(var(--primary) / 0.28)',
            boxShadow: '0 2px 12px hsl(220 50% 5% / 0.35)',
            opacity: floatingButtonsVisible ? 1 : 0,
            pointerEvents: floatingButtonsVisible ? 'auto' : 'none',
            transition: 'opacity 0.5s',
          }}
          aria-label="Center on current verse"
          data-testid="button-center-on-verse"
        >
          <LocateFixed className="w-4 h-4" style={{ color: 'hsl(var(--primary) / 0.80)' }} />
        </button>

        <div
          className="flex items-center justify-center gap-8 flex-shrink-0 relative"
          style={{
            zIndex: 1,
            paddingTop: '18px',
            paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 22px)',
            borderTop: '1px solid hsl(var(--border) / 0.12)',
            background: 'hsl(var(--background) / 0.88)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
          }}
        >
          <button
            onClick={() => seekRelative(-15)}
            className="w-12 h-12 flex items-center justify-center rounded-full text-foreground/65 hover:text-foreground hover:bg-muted/50 active:scale-90 transition-all"
            aria-label="Rewind 15 seconds"
            data-testid="button-overlay-rewind"
          >
            <RotateCcw className="w-6 h-6" />
          </button>

          <button
            onClick={isPlaying ? pause : (onPlay ?? resume)}
            className="w-16 h-16 flex items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 active:scale-90 shadow-lg shadow-primary/30 transition-all"
            aria-label={isPlaying ? 'Pause' : 'Play'}
            data-testid="button-overlay-play-pause"
          >
            {isLoading ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-7 h-7 fill-current" />
            ) : (
              <Play className="w-7 h-7 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => seekRelative(15)}
            className="w-12 h-12 flex items-center justify-center rounded-full text-foreground/65 hover:text-foreground hover:bg-muted/50 active:scale-90 transition-all"
            aria-label="Forward 15 seconds"
            data-testid="button-overlay-forward"
          >
            <RotateCw className="w-6 h-6" />
          </button>
        </div>
      </div>

      {showSaveSheet && bookName && chapter != null && (
        <SaveVerseSheet
          open={showSaveSheet}
          onClose={() => {
            setShowSaveSheet(false);
            if (onSaveSheetClose) onSaveSheetClose();
            if (wasPlayingRef.current) {
              wasPlayingRef.current = false;
              resume();
            }
          }}
          verseText={selectedVerse}
          bookName={bookName}
          chapter={chapter}
          verseReference={`${bookName} ${chapter}`}
          initialView={pendingShareFriendId ? 'send' : undefined}
          preselectedFriendId={pendingShareFriendId ?? undefined}
        />
      )}
    </>
  , document.body
  );
}