import { createContext, useContext, useState, useRef, useCallback, useEffect, ReactNode } from "react";
import { getBookImage } from "@/lib/bookImages";
import { saveListeningProgress, getListeningProgress } from "@/lib/listeningProgress";
import { toCanonicalBook } from "@/lib/bookUtils";
import { queryClient } from "@/lib/queryClient";

function canonicalChapterString(track: { type: string; title: string; bookName?: string; chapter?: number }): string {
  if (track.type !== 'scripture') return track.title;
  if (track.bookName && track.chapter != null) {
    return `${toCanonicalBook(track.bookName)} ${track.chapter}`;
  }
  const match = track.title.match(/^(.+?)\s+(\d.*)$/);
  if (match) {
    return `${toCanonicalBook(match[1])} ${match[2]}`;
  }
  return track.title;
}

export interface AudioTrack {
  type: 'scripture';
  audioUrl: string;
  title: string;
  subtitle?: string;
  bookName?: string;
  chapter?: number;
  artwork?: string;
  fullReference?: string;
  sourceRoute?: string;
}

export interface TodayReadingChapter {
  bookName: string;
  chapter: number;
  title: string;
}

export type PlaybackContext = 'audio_bible' | 'today_reading';

interface GlobalAudioContextType {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isLoading: boolean;
  hasEnded: boolean;
  error: string | null;
  playbackRate: number;
  sleepTimerRemaining: number | null;
  chapterQueueLength: number;
  suppressMiniPlayer: boolean;
  readAlongActive: boolean;
  play: (track: AudioTrack) => void;
  loadTrack: (track: AudioTrack, startTime?: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  seek: (time: number) => void;
  seekRelative: (seconds: number) => void;
  clearEnded: () => void;
  setPlaybackRate: (rate: number) => void;
  setSleepTimer: (minutes: number | null) => void;
  setAutoAdvanceTrack: (track: AudioTrack | null) => void;
  setChapterQueue: (tracks: AudioTrack[]) => void;
  clearChapterQueue: () => void;
  setSuppressMiniPlayer: (suppress: boolean) => void;
  setReadAlongActive: (active: boolean) => void;
  resetReadAlongActive: () => void;
  setPlaybackContext: (ctx: PlaybackContext) => void;
  seedTodayReadingQueue: (chapters: TodayReadingChapter[], language: string) => void;
}

const GlobalAudioContext = createContext<GlobalAudioContextType | null>(null);

export function useGlobalAudio() {
  const context = useContext(GlobalAudioContext);
  if (!context) {
    throw new Error("useGlobalAudio must be used within GlobalAudioProvider");
  }
  return context;
}

export function GlobalAudioProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoAdvanceTrackRef = useRef<AudioTrack | null>(null);
  const chapterQueueRef = useRef<AudioTrack[]>([]);
  const playbackContextRef = useRef<PlaybackContext | null>(null);
  const isSeekingRef = useRef(false);
  const handleEndedRef = useRef<(() => void) | null>(null);
  // AbortController for the in-flight seedTodayReadingQueue fetch loop.
  // Replaced each time seedTodayReadingQueue is called so that stale seed
  // operations (e.g. from a previous day or plan switch) are cancelled.
  const seedQueueAbortRef = useRef<AbortController | null>(null);
  // Tracks the last audio src URL that was manually advanced (via visibility/heartbeat
  // foreground sync) to prevent a race where both the native 'ended' event and the
  // foreground sync both call handleEnded for the same chapter.
  const lastManualAdvanceSrcRef = useRef<string | null>(null);
  // Prevents double-advance when both the heartbeat/foreground-sync AND the native
  // 'ended' DOM event call handleEnded for the same chapter-end transition.
  const isAdvancingRef = useRef(false);
  // Per-src guard: once we have processed the 'ended' event for a given audio src URL,
  // any further 'ended' events for that same src are silently dropped. This closes the
  // race where iOS fires a stale 'play' event from the OLD chapter (resetting
  // isAdvancingRef) before the queued 'ended' event for that same chapter fires, which
  // would otherwise trigger a second advance past the correct next chapter.
  const processedEndedSrcRef = useRef<string | null>(null);
  // Set to true when audio.src is replaced for the next chapter and cleared when the
  // new chapter's playing event fires. During this window, timeupdate events are
  // ignored because iOS/Safari may emit a final timeupdate with the OLD chapter's
  // currentTime right after audio.src changes, before the element resets to 0.
  const isTransitioningRef = useRef(false);
  // Tracks the USER'S INTENT to play audio. Set to true when the user explicitly
  // starts or resumes playback; cleared only when the user explicitly pauses/stops,
  // a chapter ends without auto-advance, or an error occurs.
  // System-level interruptions (screen lock, audio focus loss) do NOT clear this,
  // so that audio can be automatically resumed when the screen is unlocked.
  const intentToPlayRef = useRef(false);
  const [suppressMiniPlayer, setSuppressMiniPlayer] = useState(false);
  const [readAlongActive, setReadAlongActiveState] = useState(false);

  const setReadAlongActive = useCallback((active: boolean) => {
    try { localStorage.setItem('readAlong', active ? 'true' : 'false'); } catch {}
    setReadAlongActiveState(active);
  }, []);

  const resetReadAlongActive = useCallback(() => {
    setReadAlongActiveState(false);
  }, []);

  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [sleepTimerRemaining, setSleepTimerRemaining] = useState<number | null>(null);
  const [chapterQueueLength, setChapterQueueLength] = useState(0);
  const sleepTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fadeIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Used to delay stall recovery so a brief network hiccup does not restart unnecessarily
  const stallRecoveryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Loading timeout: if audio hasn't started playing within this window, surface an error
  // instead of spinning forever (covers cases where the audio element stalls indefinitely
  // without firing an 'error' event — e.g. proxy hangs, CDN blocked, zero-byte file).
  const loadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Create audio element on mount
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = 1;
    audioRef.current = audio;

    // Event handlers
    const handleTimeUpdate = () => {
      // Skip update while a seek is in-flight; the seeked handler will sync us.
      if (isSeekingRef.current) return;
      // Skip the brief window right after audio.src is swapped — on iOS/Safari the
      // element may emit one final timeupdate with the OLD chapter's currentTime.
      if (isTransitioningRef.current) return;
      setCurrentTime(audio.currentTime || 0);
    };
    const handleSeeked = () => {
      isSeekingRef.current = false;
      setCurrentTime(audio.currentTime || 0);
    };
    const handleDurationChange = () => setDuration(audio.duration || 0);
    const handleLoadedMetadata = () => {
      console.log('[GlobalAudio] Metadata loaded, duration:', audio.duration);
      setDuration(audio.duration || 0);
      setIsLoading(false);
    };
    const handleCanPlay = () => {
      console.log('[GlobalAudio] Can play');
      setIsLoading(false);
    };
    const handlePlay = () => {
      console.log('[GlobalAudio] play event');
      // Synchronously mark audio as playing before React state updates.
      (window as any).__upperRoomIsPlaying = true;
      // Chapter is starting to play — clear the transition guard.
      isTransitioningRef.current = false;
      // Reset the double-advance guard — new chapter is now playing.
      isAdvancingRef.current = false;
      setIsPlaying(true);
      setHasEnded(false);
      setError(null);
      // Reset the manual-advance guard so that if this same URL is played again later
      // and the screen-lock bug recurs, the foreground sync can trigger advance.
      lastManualAdvanceSrcRef.current = null;
    };
    const handlePlaying = () => {
      console.log('[GlobalAudio] playing event — audio outputting');
      // Clear any pending stall recovery — audio is playing again.
      if (stallRecoveryTimerRef.current !== null) {
        clearTimeout(stallRecoveryTimerRef.current);
        stallRecoveryTimerRef.current = null;
      }
      // Clear the loading timeout — audio is now confirmed playing.
      if (loadingTimeoutRef.current !== null) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      // New chapter is confirmed playing — clear the transition guard so that
      // timeupdate events are accepted again.
      isTransitioningRef.current = false;
      // Reset the double-advance guard — new chapter is confirmed playing.
      isAdvancingRef.current = false;
      setIsPlaying(true);
      setIsLoading(false);
      setHasEnded(false);
      setError(null);
    };
    const clearStallTimer = () => {
      if (stallRecoveryTimerRef.current !== null) {
        clearTimeout(stallRecoveryTimerRef.current);
        stallRecoveryTimerRef.current = null;
      }
    };
    const handleStalled = () => {
      console.warn('[GlobalAudio] Stalled — network download stopped');
      setIsLoading(true);
      // If the user intends to play, schedule a stall recovery after 4 seconds.
      // This covers the common Android scenario where the OS drops the streaming
      // connection when the screen locks. We save the timestamp so we can seek
      // back to the correct position after reloading the source.
      clearStallTimer();
      if (intentToPlayRef.current) {
        const stalledSrc = audio.src;
        const stalledAt = audio.currentTime;
        stallRecoveryTimerRef.current = setTimeout(() => {
          stallRecoveryTimerRef.current = null;
          const a = audioRef.current;
          if (!a || !intentToPlayRef.current) return;
          if (a.src !== stalledSrc) return; // src changed — different chapter loading
          if (!a.paused || a.ended) return; // already recovered or finished
          console.log('[GlobalAudio] Stall recovery: reloading src from', stalledAt.toFixed(1), 's');
          a.src = stalledSrc;
          a.load();
          const onSeekable = () => {
            a.removeEventListener('loadedmetadata', onSeekable);
            if (stalledAt > 0) a.currentTime = stalledAt;
            a.play().catch((err) => {
              console.warn('[GlobalAudio] Stall recovery play() failed:', err.name);
            });
          };
          a.addEventListener('loadedmetadata', onSeekable);
        }, 4000);
      }
    };
    const handlePause = () => {
      console.log('[GlobalAudio] Paused');
      // Cancel any pending stall recovery — user (or system) has paused.
      clearStallTimer();
      // Synchronously mark audio as not playing before React state updates.
      (window as any).__upperRoomIsPlaying = false;
      setIsPlaying(false);
    };
    const handleEnded = () => {
      // Guard against double-advance: both the heartbeat/foreground-sync AND the
      // native DOM 'ended' event can call this for the same chapter-end transition.
      // The first caller wins; subsequent calls are no-ops until the next chapter plays.
      if (isAdvancingRef.current) {
        console.log('[GlobalAudio] handleEnded: advance already in progress — skipping duplicate call');
        return;
      }
      isAdvancingRef.current = true;

      const ctx = playbackContextRef.current;
      console.log('[GlobalAudio] Chapter ended | playback context:', ctx ?? 'none');

      // Synchronously mark audio as not playing before React state updates.
      (window as any).__upperRoomIsPlaying = false;
      // Mark as not playing immediately — critical for correct UI and timer state
      setIsPlaying(false);

      // Auto-advance is used by both the Audio Bible (Library.tsx) and
      // Today's Reading intermediate chapters (Home.tsx). For intermediate
      // Today's Reading chapters, HomeAudioBiblePlayer pre-registers the
      // next chapter via setAutoAdvanceTrack so the advance fires directly
      // inside this handler — keeping the iOS audio session alive through
      // the transition (prevents NotAllowedError on screen lock).
      // The LAST chapter of Today's Reading does NOT set autoAdvanceTrack,
      // so it falls through to setHasEnded(true) below, which triggers the
      // day-complete modal and progress APIs via the React hasEnded chain.
      let nextTrack: AudioTrack | null = null;
      nextTrack = autoAdvanceTrackRef.current;
      if (nextTrack) {
        autoAdvanceTrackRef.current = null;
        console.log('[GlobalAudio] Auto-advancing to:', nextTrack.title, '| context:', ctx ?? 'none');
        // Keep the chapter queue in sync: if the front of the queue is the same
        // track we are now advancing to (it was pre-registered by HomeAudioBiblePlayer
        // AND also pushed into the queue by Home.tsx), remove it from the queue so
        // it is not replayed when the queue is consumed after the next navigation.
        if (
          ctx === 'today_reading' &&
          chapterQueueRef.current.length > 0 &&
          chapterQueueRef.current[0].audioUrl === nextTrack.audioUrl
        ) {
          chapterQueueRef.current = chapterQueueRef.current.slice(1);
          setChapterQueueLength(chapterQueueRef.current.length);
          console.log('[GlobalAudio] Queue synced after autoAdvance — remaining queue:', chapterQueueRef.current.length);
        }
      }

      // If no single-step auto-advance is registered (e.g. the user navigated away
      // from Home while Today's Reading was playing, causing the HomeAudioBiblePlayer
      // cleanup to clear autoAdvanceTrackRef), fall back to the chapter queue which
      // was populated when playback started and persists across navigation.
      if (!nextTrack && ctx === 'today_reading' && chapterQueueRef.current.length > 0) {
        nextTrack = chapterQueueRef.current[0];
        chapterQueueRef.current = chapterQueueRef.current.slice(1);
        setChapterQueueLength(chapterQueueRef.current.length);
        console.log('[GlobalAudio] Auto-advancing from queue to:', nextTrack.title, '| remaining queue:', chapterQueueRef.current.length);
      }

      if (!nextTrack) {
        isAdvancingRef.current = false;
        intentToPlayRef.current = false;
        setHasEnded(true);
        try { sessionStorage.removeItem('__current_track'); } catch {}
        return;
      }

      // -- Controlled next-chapter transition --
      // This sequence is required for reliable playback across all browsers,
      // especially iOS Safari where audio.play() immediately after src change
      // causes AbortError which was previously swallowed, leaving the UI stuck.
      setCurrentTrack(nextTrack);
      setCurrentTime(0);
      setDuration(0);
      setHasEnded(false);
      setError(null);
      setIsLoading(true);
      try { sessionStorage.setItem('__current_track', JSON.stringify(nextTrack)); } catch {}

      // Clear any in-progress volume fade from the previous chapter
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      audio.volume = 1;

      // Use a one-time canplay listener to trigger play — this avoids AbortError
      // on iOS/Safari where play() immediately after src change is not allowed.
      let playAttempted = false;

      const doPlay = () => {
        if (playAttempted) return;
        playAttempted = true;
        clearNextTimeout();
        removeNextListeners();
        console.log('[GlobalAudio] canplay fired — attempting play on next chapter');
        audio.play()
          .then(() => {
            console.log('[GlobalAudio] Next chapter playing successfully');
          })
          .catch((err) => {
            // AbortError can still occur on very slow connections — it is safe
            // to ignore because the play/playing event will fire once data arrives.
            if (err.name !== 'AbortError') {
              console.error('[GlobalAudio] Next chapter play() failed:', err.name, err.message);
              isAdvancingRef.current = false;
              setIsPlaying(false);
              setIsLoading(false);
              setError('Audio playback failed. Please try again.');
            } else {
              console.log('[GlobalAudio] AbortError on next chapter — waiting for data');
            }
          });
      };

      const onNextError = () => {
        clearNextTimeout();
        removeNextListeners();
        console.error('[GlobalAudio] Error loading next chapter audio — falling back via hasEnded');
        isTransitioningRef.current = false;
        isAdvancingRef.current = false;
        setIsPlaying(false);
        setIsLoading(false);
        setHasEnded(true);
      };

      const removeNextListeners = () => {
        audio.removeEventListener('canplay', doPlay);
        audio.removeEventListener('error', onNextError);
      };

      let canplayTimeoutId: ReturnType<typeof setTimeout> | null = null;
      const clearNextTimeout = () => {
        if (canplayTimeoutId !== null) {
          clearTimeout(canplayTimeoutId);
          canplayTimeoutId = null;
        }
      };

      audio.addEventListener('canplay', doPlay);
      audio.addEventListener('error', onNextError);

      canplayTimeoutId = setTimeout(() => {
        if (!playAttempted) {
          clearNextTimeout();
          removeNextListeners();
          console.warn('[GlobalAudio] canplay timeout — audio stalled, advancing via hasEnded');
          isTransitioningRef.current = false;
          isAdvancingRef.current = false;
          setIsPlaying(false);
          setIsLoading(false);
          setHasEnded(true);
        }
      }, 8000);

      // Set src then explicitly call load() — audio.load() is required for Safari/iOS
      // to reset the media element and begin buffering the new source.
      // Raise the transition guard BEFORE changing src so that any residual timeupdate
      // events with the old chapter's position are dropped until the new chapter plays.
      isTransitioningRef.current = true;
      audio.src = nextTrack.audioUrl;
      audio.load();
      console.log('[GlobalAudio] src set and load() called for:', nextTrack.audioUrl);
    };
    const handleError = () => {
      const err = audio.error;
      console.error('[GlobalAudio] Error:', err?.code, err?.message);
      // Clear the loading timeout — the error event is the definitive failure signal.
      if (loadingTimeoutRef.current !== null) {
        clearTimeout(loadingTimeoutRef.current);
        loadingTimeoutRef.current = null;
      }
      intentToPlayRef.current = false;
      setIsLoading(false);
      setIsPlaying(false);
      setError('Audio unavailable — please try again.');
    };
    const handleWaiting = () => {
      console.log('[GlobalAudio] Buffering...');
      setIsLoading(true);
      // Treat a prolonged wait the same as a stall — schedule recovery if intent is to play.
      // Only schedule if no stall timer is already running.
      if (intentToPlayRef.current && stallRecoveryTimerRef.current === null) {
        const waitingSrc = audio.src;
        const waitingAt = audio.currentTime;
        stallRecoveryTimerRef.current = setTimeout(() => {
          stallRecoveryTimerRef.current = null;
          const a = audioRef.current;
          if (!a || !intentToPlayRef.current) return;
          if (a.src !== waitingSrc) return;
          if (!a.paused || a.ended) return;
          console.log('[GlobalAudio] Waiting recovery: reloading src from', waitingAt.toFixed(1), 's');
          a.src = waitingSrc;
          a.load();
          const onMeta = () => {
            a.removeEventListener('loadedmetadata', onMeta);
            if (waitingAt > 0) a.currentTime = waitingAt;
            a.play().catch((err) => {
              console.warn('[GlobalAudio] Waiting recovery play() failed:', err.name);
            });
          };
          a.addEventListener('loadedmetadata', onMeta);
        }, 4000);
      }
    };
    const handleLoadStart = () => {
      console.log('[GlobalAudio] Loading started');
      setIsLoading(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('seeked', handleSeeked);
    audio.addEventListener('durationchange', handleDurationChange);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('stalled', handleStalled);
    audio.addEventListener('pause', handlePause);
    // Wrap the native 'ended' event so we can guard against stale events.
    // Layer 1 — fast path: if audio.ended is false, src already changed → skip.
    // Layer 2 — per-src lock: if we already processed the ended event for this
    //   exact src URL, drop any duplicate event regardless of isAdvancingRef state.
    //   This catches the iOS race where a stale 'play' event from the OLD chapter
    //   resets isAdvancingRef before a queued 'ended' event for the same old chapter
    //   fires, which would otherwise cause a second unwanted advance.
    const handleEndedWrapper = () => {
      if (!audio.ended) {
        console.log('[GlobalAudio] ended event: audio.ended is false — advance already handled by another path, skipping');
        return;
      }
      if (processedEndedSrcRef.current === audio.src) {
        console.log('[GlobalAudio] ended event: duplicate for src already processed — skipping', audio.src.slice(-40));
        return;
      }
      processedEndedSrcRef.current = audio.src;
      // Also update the manual-advance guard so the heartbeat and visibilitychange
      // handlers know the native 'ended' event already fired for this src and will
      // not call handleEnded() a second time while audio.src still shows the old URL
      // (i.e. between hasEnded=true being set and play() being called for the next chapter).
      lastManualAdvanceSrcRef.current = audio.src;
      handleEnded();
    };
    audio.addEventListener('ended', handleEndedWrapper);
    audio.addEventListener('error', handleError);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('loadstart', handleLoadStart);
    handleEndedRef.current = handleEnded;

    return () => {
      audio.pause();
      audio.src = '';
      clearStallTimer();
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('seeked', handleSeeked);
      audio.removeEventListener('durationchange', handleDurationChange);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('stalled', handleStalled);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEndedWrapper);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('loadstart', handleLoadStart);
    };
  }, []);

  const play = useCallback((track: AudioTrack) => {
    console.log('[GlobalAudio] play() called:', track.title, track.audioUrl);
    
    const audio = audioRef.current;
    if (!audio) {
      console.error('[GlobalAudio] No audio element');
      return;
    }

    intentToPlayRef.current = true;

    // Clear any pending auto-advance so a manual play or chapter skip can
    // never be overridden by a stale next-track reference.
    autoAdvanceTrackRef.current = null;
    
    // Reset state
    setError(null);
    setIsLoading(true);
    setCurrentTrack(track);
    try {
      sessionStorage.setItem('__current_track', JSON.stringify(track));
    } catch {}
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    // Clear the per-src ended guard so this track's 'ended' event will be
    // processed even if the same URL was played and ended previously.
    processedEndedSrcRef.current = null;

    // Clear any in-progress fade
    if (fadeIntervalRef.current) {
      clearInterval(fadeIntervalRef.current);
      fadeIntervalRef.current = null;
    }

    // Start quiet — will fade in after play() succeeds
    audio.volume = 0;
    audio.muted = false;
    
    // Set source and explicitly load before playing — this is required for
    // Safari/iOS to correctly buffer the new source before play() is called.
    // Raise the transition guard so residual timeupdate events from any previous
    // track are dropped until this new track's playing event fires.
    isTransitioningRef.current = true;
    audio.src = track.audioUrl;
    audio.load();

    // Loading timeout: if audio hasn't started playing within 20 seconds,
    // surface a user-visible error instead of spinning forever.
    if (loadingTimeoutRef.current !== null) {
      clearTimeout(loadingTimeoutRef.current);
    }
    loadingTimeoutRef.current = setTimeout(() => {
      loadingTimeoutRef.current = null;
      const a = audioRef.current;
      if (!a) return;
      // Only fire if audio is still paused and hasn't started — if it's already
      // playing, the 'playing' event would have cleared this timeout already.
      if (a.paused && !a.ended) {
        console.error('[GlobalAudio] Loading timeout — audio did not start within 20s:', track.audioUrl);
        intentToPlayRef.current = false;
        isTransitioningRef.current = false;
        setIsLoading(false);
        setIsPlaying(false);
        setError('Audio unavailable — please try again.');
      }
    }, 20000);

    const startFade = () => {
      if (fadeIntervalRef.current) {
        clearInterval(fadeIntervalRef.current);
        fadeIntervalRef.current = null;
      }
      const FADE_DURATION = 1500;
      const STEPS = 30;
      const STEP_MS = FADE_DURATION / STEPS;
      let step = 0;
      fadeIntervalRef.current = setInterval(() => {
        step++;
        const a = audioRef.current;
        if (a) a.volume = Math.min(1, step / STEPS);
        if (step >= STEPS) {
          clearInterval(fadeIntervalRef.current!);
          fadeIntervalRef.current = null;
        }
      }, STEP_MS);
    };

    // Safety timeout: if no play/playing event fires within 5 seconds, clear
    // the transition guard so timeupdate events are not dropped permanently.
    const safetyTimeoutId = setTimeout(() => {
      if (isTransitioningRef.current) {
        console.warn('[GlobalAudio] Safety timeout: clearing stuck isTransitioningRef');
        isTransitioningRef.current = false;
        if (audioRef.current && audioRef.current.volume === 0) {
          audioRef.current.volume = 1;
        }
      }
    }, 5000);

    // Safety timeout for volume: force volume to 1 if fade hasn't started within 3s.
    const volumeSafetyTimeoutId = setTimeout(() => {
      if (audioRef.current && audioRef.current.volume === 0 && !fadeIntervalRef.current) {
        console.warn('[GlobalAudio] Volume safety timeout: restoring volume to 1');
        audioRef.current.volume = 1;
      }
    }, 3000);

    const attemptPlay = () => {
      audio.play()
        .then(() => {
          clearTimeout(safetyTimeoutId);
          clearTimeout(volumeSafetyTimeoutId);
          console.log('[GlobalAudio] Play started successfully');
          startFade();
        })
        .catch((err) => {
          console.error('[GlobalAudio] Play failed:', err.name, err.message);

          if (err.name === 'NotAllowedError') {
            clearTimeout(safetyTimeoutId);
            clearTimeout(volumeSafetyTimeoutId);
            isTransitioningRef.current = false;
            audio.volume = 1;
            setError('Tap anywhere to enable audio, then try again');
            setIsLoading(false);
          } else if (err.name === 'AbortError') {
            // Source changed mid-load — wait for canplay and retry once.
            // This is common on iOS Safari when src and play() are called in rapid succession.
            console.log('[GlobalAudio] AbortError — waiting for canplay to retry');
            const retryOnReady = () => {
              audio.removeEventListener('canplay', retryOnReady);
              audio.play()
                .then(() => {
                  clearTimeout(safetyTimeoutId);
                  clearTimeout(volumeSafetyTimeoutId);
                  console.log('[GlobalAudio] Retry play succeeded');
                  startFade();
                })
                .catch((retryErr) => {
                  if (retryErr.name !== 'AbortError') {
                    clearTimeout(safetyTimeoutId);
                    clearTimeout(volumeSafetyTimeoutId);
                    console.error('[GlobalAudio] Retry play failed:', retryErr.name);
                    isTransitioningRef.current = false;
                    audio.volume = 1;
                    setError('Audio playback failed. Please try again.');
                    setIsLoading(false);
                  }
                });
            };
            audio.addEventListener('canplay', retryOnReady);
          } else if (err.name === 'NotSupportedError') {
            clearTimeout(safetyTimeoutId);
            clearTimeout(volumeSafetyTimeoutId);
            isTransitioningRef.current = false;
            audio.volume = 1;
            setError('Audio format not supported');
            setIsLoading(false);
          } else {
            clearTimeout(safetyTimeoutId);
            clearTimeout(volumeSafetyTimeoutId);
            isTransitioningRef.current = false;
            audio.volume = 1;
            setError('Audio playback failed. Please try again.');
            setIsLoading(false);
          }
        });
    };

    attemptPlay();
  }, []);

  const loadTrack = useCallback((track: AudioTrack, startTime?: number) => {
    const audio = audioRef.current;
    if (!audio) return;

    setError(null);
    setIsLoading(false);
    setCurrentTrack(track);
    try {
      sessionStorage.setItem('__current_track', JSON.stringify(track));
    } catch {}
    setCurrentTime(startTime || 0);
    setDuration(0);
    setHasEnded(false);
    setIsPlaying(false);

    audio.volume = 1;
    audio.muted = false;
    isTransitioningRef.current = true;
    audio.src = track.audioUrl;
    audio.preload = 'auto';

    if (startTime && startTime > 0) {
      const onCanSeek = () => {
        audio.currentTime = startTime;
        setCurrentTime(startTime);
        audio.removeEventListener('loadedmetadata', onCanSeek);
      };
      audio.addEventListener('loadedmetadata', onCanSeek);
    }
  }, []);

  const pause = useCallback(() => {
    intentToPlayRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const resume = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      intentToPlayRef.current = true;
      audio.volume = 1;
      audio.play().catch((err) => {
        console.error('[GlobalAudio] Resume failed:', err);
        intentToPlayRef.current = false;
        setError('Unable to resume audio');
      });
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    intentToPlayRef.current = false;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
      audio.src = '';
    }
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    setError(null);
    setIsLoading(false);
    try {
      sessionStorage.removeItem('__current_track');
      sessionStorage.removeItem('__pre_auth_player');
    } catch {}
  }, []);

  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      isSeekingRef.current = true;
      audioRef.current.currentTime = time;
      setCurrentTime(time); // optimistic — keeps slider in sync immediately
    }
  }, []);

  const seekRelative = useCallback((seconds: number) => {
    if (audioRef.current) {
      const currentDuration = audioRef.current.duration;
      const newTime = audioRef.current.currentTime + seconds;
      const clampedTime = currentDuration && !isNaN(currentDuration) && currentDuration > 0
        ? Math.max(0, Math.min(currentDuration, newTime))
        : Math.max(0, newTime);
      isSeekingRef.current = true;
      audioRef.current.currentTime = clampedTime;
      setCurrentTime(clampedTime);
    }
  }, []);

  const clearEnded = useCallback(() => {
    setHasEnded(false);
  }, []);

  const setAutoAdvanceTrack = useCallback((track: AudioTrack | null) => {
    autoAdvanceTrackRef.current = track;
  }, []);

  const setChapterQueue = useCallback((tracks: AudioTrack[]) => {
    chapterQueueRef.current = tracks;
    setChapterQueueLength(tracks.length);
    // Do NOT clear autoAdvanceTrackRef here — HomeAudioBiblePlayer may have just
    // registered the immediately-next chapter via setAutoAdvanceTrack for the iOS
    // session-keep-alive benefit. Wiping it would defeat that registration.
    // Library.tsx auto-advance is isolated by setPlaybackContext('audio_bible') which
    // clears the queue; similarly setPlaybackContext('today_reading') already clears
    // any stale Library auto-advance ref, so no extra clearing is needed here.
  }, []);

  const clearChapterQueue = useCallback(() => {
    chapterQueueRef.current = [];
    setChapterQueueLength(0);
    autoAdvanceTrackRef.current = null;
    // Cancel any in-flight seed operation
    if (seedQueueAbortRef.current) {
      seedQueueAbortRef.current.abort();
      seedQueueAbortRef.current = null;
    }
  }, []);

  // Fetch audio URLs for all remaining Today's Reading chapters and build the
  // chapter queue inside GlobalAudioContext so it persists across navigation.
  // Chapters whose audio URL fetch fails are silently skipped — the queue may
  // be partial but never blocks playback (autoAdvanceTrackRef is the primary
  // advance path; the queue is the durable off-Home fallback).
  const seedTodayReadingQueue = useCallback((chapters: TodayReadingChapter[], language: string) => {
    // Cancel any previous seed operation
    if (seedQueueAbortRef.current) {
      seedQueueAbortRef.current.abort();
    }
    const ctrl = new AbortController();
    seedQueueAbortRef.current = ctrl;

    // Reset queue immediately so we start fresh
    chapterQueueRef.current = [];
    setChapterQueueLength(0);

    console.log('[GlobalAudio] Seeding today\'s reading queue:', chapters.map(c => c.title));

    // Build the queue for each chapter, preferring the TanStack Query cache
    // (already populated by Home.tsx's prefetch effect) before falling back to
    // a live network fetch. Using the cache avoids redundant network traffic and
    // makes the first few queue entries available immediately.
    (async () => {
      for (const ch of chapters) {
        if (ctrl.signal.aborted) break;

        // Check TanStack Query cache first
        const cached = queryClient.getQueryData<{ audioUrl?: string | null }>(
          ['/api/bible/chapter', ch.bookName, ch.chapter, language]
        );
        if (cached?.audioUrl) {
          if (ctrl.signal.aborted) break;
          const track: AudioTrack = {
            type: 'scripture',
            audioUrl: cached.audioUrl,
            title: ch.title,
            subtitle: 'Audio Bible',
            bookName: ch.bookName,
            chapter: ch.chapter,
            sourceRoute: '/',
          };
          chapterQueueRef.current = [...chapterQueueRef.current, track];
          setChapterQueueLength(chapterQueueRef.current.length);
          console.log('[GlobalAudio] Queue seeded (cache) +', ch.title, '→ queue length:', chapterQueueRef.current.length);
          continue;
        }

        // Cache miss — fetch from API
        try {
          const res = await fetch(
            `/api/bible/chapter/${encodeURIComponent(ch.bookName)}/${ch.chapter}?language=${encodeURIComponent(language)}`,
            { signal: ctrl.signal }
          );
          if (!res.ok) continue;
          const data: { audioUrl?: string | null } = await res.json();
          if (!data.audioUrl) continue;
          if (ctrl.signal.aborted) break;
          const track: AudioTrack = {
            type: 'scripture',
            audioUrl: data.audioUrl,
            title: ch.title,
            subtitle: 'Audio Bible',
            bookName: ch.bookName,
            chapter: ch.chapter,
            sourceRoute: '/',
          };
          chapterQueueRef.current = [...chapterQueueRef.current, track];
          setChapterQueueLength(chapterQueueRef.current.length);
          console.log('[GlobalAudio] Queue seeded (fetch) +', ch.title, '→ queue length:', chapterQueueRef.current.length);
        } catch (err: unknown) {
          if (err instanceof Error && err.name === 'AbortError') break;
          console.warn('[GlobalAudio] seedTodayReadingQueue: fetch failed for', ch.title, err instanceof Error ? err.message : String(err));
        }
      }
      if (!ctrl.signal.aborted) {
        console.log('[GlobalAudio] Queue seed complete. Total:', chapterQueueRef.current.length);
      }
    })();
  }, []);

  const setPlaybackContext = useCallback((ctx: PlaybackContext) => {
    console.log('[GlobalAudio] Playback context set:', ctx);
    playbackContextRef.current = ctx;
    if (ctx === 'audio_bible') {
      // Audio Bible is now authoritative — clear any Today's Reading queue so
      // it cannot interfere with canonical Bible order continuation. Also cancel
      // any in-flight seedTodayReadingQueue fetch so it does not race against the
      // now-active audio_bible context.
      if (seedQueueAbortRef.current) {
        seedQueueAbortRef.current.abort();
        seedQueueAbortRef.current = null;
      }
      chapterQueueRef.current = [];
      setChapterQueueLength(0);
      processedEndedSrcRef.current = null;
    } else if (ctx === 'today_reading') {
      // Today's Reading takes over — clear any pending Audio Bible single-track advance.
      autoAdvanceTrackRef.current = null;
    }
  }, []);

  const handleSetPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const handleSetSleepTimer = useCallback((minutes: number | null) => {
    if (sleepTimerRef.current) {
      clearInterval(sleepTimerRef.current);
      sleepTimerRef.current = null;
    }

    if (minutes === null || minutes <= 0) {
      setSleepTimerRemaining(null);
      return;
    }

    let remaining = minutes * 60;
    setSleepTimerRemaining(remaining);

    sleepTimerRef.current = setInterval(() => {
      remaining -= 1;
      setSleepTimerRemaining(remaining);
      if (remaining <= 0) {
        if (sleepTimerRef.current) {
          clearInterval(sleepTimerRef.current);
          sleepTimerRef.current = null;
        }
        setSleepTimerRemaining(null);
        if (audioRef.current) {
          audioRef.current.pause();
        }
      }
    }, 1000);
  }, []);

  useEffect(() => {
    return () => {
      if (sleepTimerRef.current) {
        clearInterval(sleepTimerRef.current);
      }
    };
  }, []);

  // Automatic listening time tracking - logs every 60 seconds while playing
  const lastLogTimeRef = useRef<number>(0);
  const trackingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const getAnonymousId = useCallback(() => {
    let id = localStorage.getItem('upperroom_anon_id');
    if (!id) {
      id = `anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      localStorage.setItem('upperroom_anon_id', id);
    }
    return id;
  }, []);

  useEffect(() => {
    if (isPlaying && currentTrack) {
      lastLogTimeRef.current = Date.now();

      // Record listening activity timestamp (once per session start, fire-and-forget)
      fetch('/api/progress/last-listened', {
        method: 'POST',
        credentials: 'include',
      }).catch(() => {});
      
      trackingIntervalRef.current = setInterval(async () => {
        const audio = audioRef.current;

        // If the audio element has already ended or paused (e.g. screen lock on iOS
        // throttled JS and the 'ended' event was never delivered), don't log stale time.
        // Instead, clear the interval and trigger the chapter-advance logic so the
        // player moves on rather than accumulating hours on a single chapter.
        if (audio && (audio.ended || audio.paused)) {
          if (trackingIntervalRef.current) {
            clearInterval(trackingIntervalRef.current);
            trackingIntervalRef.current = null;
          }
          if (audio.ended) {
            // Guard against double-advance with the visibility handler
            if (lastManualAdvanceSrcRef.current !== audio.src) {
              lastManualAdvanceSrcRef.current = audio.src;
              console.log('[GlobalAudio] Heartbeat: audio already ended — triggering advance');
              handleEndedRef.current?.();
            }
          }
          return;
        }

        const rawElapsed = Math.floor((Date.now() - lastLogTimeRef.current) / 1000);
        if (rawElapsed < 10) return;
        const elapsed = Math.min(rawElapsed, 120);
        
        lastLogTimeRef.current = Date.now();
        
        try {
          const body = {
            type: currentTrack.type,
            durationSeconds: elapsed,
            anonymousId: getAnonymousId(),
            ...(currentTrack.type === 'scripture' && currentTrack.title ? { chapter: canonicalChapterString(currentTrack) } : {}),
          };
          await fetch('/api/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(body),
          });
        } catch {
          // Silent fail - don't interrupt playback
        }
      }, 60000);

      return () => {
        if (trackingIntervalRef.current) {
          clearInterval(trackingIntervalRef.current);
          trackingIntervalRef.current = null;
        }
        // Log remaining time on pause/stop (capped at 120s to prevent background-throttle inflation).
        // Reset the ref immediately after reading it so that flushAndSnapshot (pagehide /
        // visibilitychange) cannot re-send the same seconds if it fires right after this cleanup.
        const remaining = Math.min(Math.floor((Date.now() - lastLogTimeRef.current) / 1000), 120);
        lastLogTimeRef.current = Date.now();
        if (remaining >= 5 && currentTrack) {
          fetch('/api/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({
              type: currentTrack.type,
              durationSeconds: remaining,
              anonymousId: getAnonymousId(),
              ...(currentTrack.type === 'scripture' && currentTrack.title ? { chapter: canonicalChapterString(currentTrack) } : {}),
            }),
          }).catch(() => {});
        }
      };
    } else {
      if (trackingIntervalRef.current) {
        clearInterval(trackingIntervalRef.current);
        trackingIntervalRef.current = null;
      }
    }
  }, [isPlaying, currentTrack, getAnonymousId]);


  // Flush untracked time and snapshot state on page hide / unload
  useEffect(() => {
    const isPlayingRef = { current: isPlaying };
    const currentTrackRef = { current: currentTrack };

    isPlayingRef.current = isPlaying;
    currentTrackRef.current = currentTrack;

    const flushAndSnapshot = () => {
      const track = currentTrackRef.current;
      const playing = isPlayingRef.current;
      if (!track) return;

      const elapsed = Math.min(Math.floor((Date.now() - lastLogTimeRef.current) / 1000), 120);
      // Reset the reference immediately so that if multiple events fire in sequence
      // (e.g. visibilitychange then pagehide on iOS) the same seconds are not sent twice,
      // and the next heartbeat does not re-count time already reported here.
      lastLogTimeRef.current = Date.now();

      if (elapsed >= 10) {
        const body = JSON.stringify({
          type: track.type,
          durationSeconds: elapsed,
          anonymousId: (() => {
            try {
              let id = localStorage.getItem('upperroom_anon_id');
              if (!id) {
                id = `anon-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
                localStorage.setItem('upperroom_anon_id', id);
              }
              return id;
            } catch { return 'anon-unknown'; }
          })(),
          ...(track.type === 'scripture' && track.title ? { chapter: canonicalChapterString(track) } : {}),
        });
        try {
          navigator.sendBeacon('/api/progress', new Blob([body], { type: 'application/json' }));
        } catch {
          fetch('/api/progress', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            keepalive: true,
            body,
          }).catch(() => {});
        }
      }

      if (playing && audioRef.current) {
        try {
          sessionStorage.setItem('upperRoomReloadRestored', '1');
          const existing = getListeningProgress();
          if (existing) {
            saveListeningProgress({
              ...existing,
              timeSeconds: Math.floor(audioRef.current.currentTime || 0),
              lastUpdated: Date.now(),
              bookName: track.bookName,
              chapterNum: track.chapter,
              wasPlaying: true,
              restoredFromReload: true,
            });
          }
        } catch {}
      }
    };

    const handlePageHide = () => flushAndSnapshot();
    const handleBeforeUnload = () => flushAndSnapshot();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushAndSnapshot();
        return;
      }
      // Page became visible again (screen unlocked / app foregrounded)
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.ended) {
        // iOS/Android: 'ended' may not have fired while JS was backgrounded.
        // Guard against double-advance if native ended event already ran.
        if (lastManualAdvanceSrcRef.current === audio.src) return;
        lastManualAdvanceSrcRef.current = audio.src;
        console.log('[GlobalAudio] Foreground sync: audio ended while backgrounded — triggering advance');
        handleEndedRef.current?.();
      } else if (audio.paused && intentToPlayRef.current) {
        // Android/iOS: audio was interrupted by the system (screen lock, audio focus loss)
        // while the user still intended to play. Automatically resume.
        console.log('[GlobalAudio] Foreground sync: audio paused by system — resuming (user intent = play)');
        audio.play()
          .then(() => {
            setIsPlaying(true);
            setError(null);
          })
          .catch((err) => {
            console.warn('[GlobalAudio] Foreground auto-resume failed:', err.name, '— showing paused state');
            intentToPlayRef.current = false;
            setIsPlaying(false);
          });
      } else if (audio.paused && !intentToPlayRef.current) {
        // User had explicitly paused before backgrounding — sync state
        setIsPlaying(false);
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isPlaying, currentTrack]);

  // Set up Media Session action handlers only when scripture audio is playing
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack || currentTrack.type !== 'scripture') {
      return;
    }

    const handlePlay = () => {
      if (audioRef.current) {
        intentToPlayRef.current = true;
        audioRef.current.play().catch(console.error);
        setIsPlaying(true);
      }
    };

    const handlePause = () => {
      if (audioRef.current) {
        intentToPlayRef.current = false;
        audioRef.current.pause();
        setIsPlaying(false);
      }
    };

    const handleStop = () => {
      intentToPlayRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      setIsPlaying(false);
    };

    const handleSeekBackward = () => {
      if (audioRef.current) {
        audioRef.current.currentTime = Math.max(0, audioRef.current.currentTime - 15);
        setCurrentTime(audioRef.current.currentTime);
      }
    };

    const handleSeekForward = () => {
      if (audioRef.current) {
        const dur = audioRef.current.duration || 0;
        audioRef.current.currentTime = Math.min(dur, audioRef.current.currentTime + 15);
        setCurrentTime(audioRef.current.currentTime);
      }
    };

    try {
      navigator.mediaSession.setActionHandler('play', handlePlay);
      navigator.mediaSession.setActionHandler('pause', handlePause);
      navigator.mediaSession.setActionHandler('stop', handleStop);
      navigator.mediaSession.setActionHandler('seekbackward', handleSeekBackward);
      navigator.mediaSession.setActionHandler('seekforward', handleSeekForward);
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        const nextTrack = autoAdvanceTrackRef.current;
        if (nextTrack && audioRef.current) {
          autoAdvanceTrackRef.current = null;
          setCurrentTrack(nextTrack);
          setCurrentTime(0);
          setDuration(0);
          setHasEnded(false);
          setError(null);
          setIsLoading(true);
          processedEndedSrcRef.current = null;
          try { sessionStorage.setItem('__current_track', JSON.stringify(nextTrack)); } catch {}
          audioRef.current.src = nextTrack.audioUrl;
          audioRef.current.play().catch(console.error);
        }
      });
      navigator.mediaSession.setActionHandler('previoustrack', null);
      console.log('[MediaSession] Scripture handlers set up');
    } catch (err) {
      console.warn('[MediaSession] Error setting action handlers:', err);
    }

    return () => {
      try {
        navigator.mediaSession.setActionHandler('play', null);
        navigator.mediaSession.setActionHandler('pause', null);
        navigator.mediaSession.setActionHandler('stop', null);
        navigator.mediaSession.setActionHandler('seekbackward', null);
        navigator.mediaSession.setActionHandler('seekforward', null);
        navigator.mediaSession.setActionHandler('nexttrack', null);
        navigator.mediaSession.setActionHandler('previoustrack', null);
      } catch (err) {
        // Ignore cleanup errors
      }
    };
  }, [currentTrack]);

  // Update Media Session metadata when scripture track changes
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack || currentTrack.type !== 'scripture') {
      return;
    }

    // Resolve artwork: prefer explicit field, then derive from bookName, then default icon.
    // The URL must be absolute so iOS / WKWebView can fetch it for the Now Playing panel.
    const resolveArtwork = (): string => {
      const raw = currentTrack.artwork
        || (currentTrack.bookName ? getBookImage(currentTrack.bookName) : null)
        || '/icon-512.png';
      // Make relative paths absolute (Vite asset imports start with /)
      if (raw.startsWith('http')) return raw;
      return `${window.location.origin}${raw}`;
    };
    const artwork = resolveArtwork();
    // JPEG artwork should be declared as image/jpeg; PNG as image/png
    const artworkType = artwork.match(/\.jpe?g$/i) ? 'image/jpeg' : 'image/png';

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.subtitle || 'The Upper Room',
        album: 'Scripture Audio',
        artwork: [
          { src: artwork, sizes: '512x512', type: artworkType },
          { src: artwork, sizes: '256x256', type: artworkType },
          { src: artwork, sizes: '192x192', type: artworkType },
          { src: artwork, sizes: '128x128', type: artworkType },
          { src: artwork, sizes: '96x96', type: artworkType },
        ],
      });
      console.log('[MediaSession] Scripture metadata updated:', currentTrack.title);
    } catch (err) {
      console.warn('[MediaSession] Error setting metadata:', err);
    }
  }, [currentTrack]);

  // Update Media Session playback state for scripture only
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack || currentTrack.type !== 'scripture') return;

    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch (err) {
      // Ignore
    }
  }, [isPlaying, currentTrack]);

  // Update Media Session position state for scripture only
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack || currentTrack.type !== 'scripture') return;
    if (!duration || duration <= 0) return;

    try {
      navigator.mediaSession.setPositionState({
        duration: duration,
        playbackRate: playbackRate,
        position: Math.min(currentTime, duration),
      });
    } catch (err) {
      // Ignore position state errors
    }
  }, [currentTime, duration, currentTrack]);

  return (
    <GlobalAudioContext.Provider
      value={{
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        isLoading,
        hasEnded,
        error,
        playbackRate,
        sleepTimerRemaining,
        chapterQueueLength,
        suppressMiniPlayer,
        readAlongActive,
        play,
        loadTrack,
        pause,
        resume,
        stop,
        seek,
        seekRelative,
        clearEnded,
        setPlaybackRate: handleSetPlaybackRate,
        setSleepTimer: handleSetSleepTimer,
        setAutoAdvanceTrack,
        setChapterQueue,
        clearChapterQueue,
        setSuppressMiniPlayer,
        setReadAlongActive,
        resetReadAlongActive,
        setPlaybackContext,
        seedTodayReadingQueue,
      }}
    >
      {children}
    </GlobalAudioContext.Provider>
  );
}
