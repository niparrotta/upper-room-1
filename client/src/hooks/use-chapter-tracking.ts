import { useEffect, useRef, useCallback } from "react";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { BIBLE_CURRICULUM } from "@/lib/bibleCurriculum";
import { useMilestone } from "@/contexts/MilestoneContext";

const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

const allBooksFlat = [
  ...BIBLE_CURRICULUM["Old Testament"],
  ...BIBLE_CURRICULUM["New Testament"],
];
const bookTotalChaptersMap = new Map<string, number>(
  allBooksFlat.map(b => [b.name, b.totalChapters])
);

export const sessionCompletedChapters = new Set<string>();

function getCompletionThreshold(bookName: string, chapter: number): number {
  const totalChapters = bookTotalChaptersMap.get(bookName);
  if (totalChapters && chapter >= totalChapters) {
    return 0.55;
  }
  return 0.9;
}

// Minimum time after a chapter transition before allowing a playback-state save.
// This guards against iOS/Safari emitting a final timeupdate with the OLD chapter's
// currentTime right after audio.src is swapped, which would save the new chapter
// at a stale end-of-previous-chapter position.
const TRANSITION_GUARD_MS = 2500;

export function useChapterTracking() {
  const { currentTrack, isPlaying, currentTime, duration, hasEnded } = useGlobalAudio();
  const { isAuthenticated } = useAuth();
  const { notifyBibleCompleted } = useMilestone();
  const completedChaptersRef = useRef<Set<string>>(new Set());
  const lastSavedTimeRef = useRef<number>(0);
  const currentTimeRef = useRef(currentTime);
  const currentTrackRef = useRef(currentTrack);
  const isPlayingRef = useRef(isPlaying);
  const durationRef = useRef(duration);
  // Records the timestamp of the most recent chapter transition so saves can be
  // suppressed during the brief window where audio.currentTime is unstable.
  const trackChangedAtRef = useRef<number>(0);

  currentTimeRef.current = currentTime;
  currentTrackRef.current = currentTrack;
  isPlayingRef.current = isPlaying;
  durationRef.current = duration;

  // Update transition timestamp whenever the playing chapter changes.
  useEffect(() => {
    trackChangedAtRef.current = Date.now();
  }, [currentTrack?.bookName, currentTrack?.chapter]);

  const advancePlaybackToNextBook = useCallback(async (bookName: string) => {
    const currentIdx = allBooksFlat.findIndex(b => b.name === bookName);
    if (currentIdx < 0 || currentIdx >= allBooksFlat.length - 1) return;
    const nextBook = allBooksFlat[currentIdx + 1];

    // If the audio has already transitioned to the next book (queue auto-advance),
    // skip writing the reset marker — savePlaybackNow will record the real position.
    if (currentTrackRef.current?.bookName === nextBook.name) {
      console.log('[ChapterTracking] advancePlaybackToNextBook: next book already active, skipping reset save');
      return;
    }

    try {
      await apiRequest("POST", "/api/progress/playback-state", {
        bookName: nextBook.name,
        chapter: 1,
        timeSeconds: 0,
      });
      // Do NOT invalidate the savedPlaybackState query here — doing so mid-playback
      // causes a refetch that can race with the active chapter transition and trigger
      // the Home.tsx restoration effect at the wrong time, jumping the chapter index.
      // The server DB has been updated; the client cache will be refreshed naturally
      // on the next page load or the next scheduled refetch.
    } catch {
    }
  }, []);

  const markComplete = useCallback(async (bookName: string, chapter: number) => {
    const key = `${bookName}-${chapter}`;
    if (completedChaptersRef.current.has(key)) return;
    completedChaptersRef.current.add(key);
    sessionCompletedChapters.add(key);
    try {
      const response = await apiRequest("POST", "/api/progress/chapter-complete", { bookName, chapter, tz: userTz });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/books'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress'] });
      queryClient.invalidateQueries({ queryKey: ['/api/progress/journey'] });
      window.dispatchEvent(new CustomEvent('chapter-completed', { detail: { bookName, chapter } }));

      try {
        const data = await response.json() as { success: boolean; bibleCompleted?: boolean; bibleCompletions?: number };
        if (data.bibleCompleted && typeof data.bibleCompletions === 'number') {
          notifyBibleCompleted(data.bibleCompletions);
        }
      } catch {
      }

      const totalChapters = bookTotalChaptersMap.get(bookName);
      if (totalChapters && chapter >= totalChapters) {
        await advancePlaybackToNextBook(bookName);
      }
    } catch {
    }
  }, [advancePlaybackToNextBook, notifyBibleCompleted]);

  const markCompleteBeacon = useCallback((bookName: string, chapter: number) => {
    const key = `${bookName}-${chapter}`;
    if (completedChaptersRef.current.has(key)) return;
    completedChaptersRef.current.add(key);
    sessionCompletedChapters.add(key);
    const body = JSON.stringify({ bookName, chapter });
    navigator.sendBeacon('/api/progress/chapter-complete', new Blob([body], { type: 'application/json' }));
    const totalChapters = bookTotalChaptersMap.get(bookName);
    if (totalChapters && chapter >= totalChapters) {
      const currentIdx = allBooksFlat.findIndex(b => b.name === bookName);
      if (currentIdx >= 0 && currentIdx < allBooksFlat.length - 1) {
        const nextBook = allBooksFlat[currentIdx + 1];
        // Only write the reset marker if the audio hasn't already transitioned.
        if (currentTrackRef.current?.bookName !== nextBook.name) {
          const nextBody = JSON.stringify({ bookName: nextBook.name, chapter: 1, timeSeconds: 0 });
          navigator.sendBeacon('/api/progress/playback-state', new Blob([nextBody], { type: 'application/json' }));
        }
      }
    }
  }, []);

  const savePlaybackNow = useCallback(async () => {
    const track = currentTrackRef.current;
    const time = currentTimeRef.current;
    if (!track?.bookName || !track?.chapter || time <= 0) return;
    // Suppress saves for a brief window after a chapter transition. On iOS/Safari,
    // audio.currentTime may briefly hold the previous chapter's end position after
    // audio.src is swapped, producing a stale save that makes the next chapter appear
    // already consumed on restore.
    if (Date.now() - trackChangedAtRef.current < TRANSITION_GUARD_MS) return;
    const now = Date.now();
    if (now - lastSavedTimeRef.current < 3000) return;
    lastSavedTimeRef.current = now;
    try {
      await apiRequest("POST", "/api/progress/playback-state", {
        bookName: track.bookName,
        chapter: track.chapter,
        timeSeconds: Math.floor(time),
      });
    } catch {
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !currentTrack?.bookName || !currentTrack?.chapter) return;
    if (hasEnded) {
      markComplete(currentTrack.bookName, currentTrack.chapter);
    }
  }, [hasEnded, isAuthenticated, currentTrack?.bookName, currentTrack?.chapter, markComplete]);

  useEffect(() => {
    if (!isAuthenticated || !currentTrack?.bookName || !currentTrack?.chapter) return;
    if (duration <= 0) return;
    const pct = currentTime / duration;
    const threshold = getCompletionThreshold(currentTrack.bookName, currentTrack.chapter);
    if (pct >= threshold) {
      markComplete(currentTrack.bookName, currentTrack.chapter);
    }
  }, [isPlaying, currentTime, duration, isAuthenticated, currentTrack?.bookName, currentTrack?.chapter, markComplete]);

  useEffect(() => {
    if (!isAuthenticated || !isPlaying) return;

    const interval = setInterval(() => {
      savePlaybackNow();
    }, 5000);

    return () => clearInterval(interval);
  }, [isAuthenticated, isPlaying, savePlaybackNow]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (!isPlaying && !hasEnded && currentTime > 0 && currentTrack?.bookName) {
      savePlaybackNow();
    }
  }, [isPlaying, hasEnded, isAuthenticated, currentTrack?.bookName, currentTrack?.chapter, savePlaybackNow, currentTime]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const handleBeforeUnload = () => {
      const track = currentTrackRef.current;
      const time = currentTimeRef.current;
      const dur = durationRef.current;
      if (!track?.bookName || !track?.chapter || time <= 0) return;
      // Skip saving if still within the post-transition guard window.
      if (Date.now() - trackChangedAtRef.current < TRANSITION_GUARD_MS) return;
      const body = JSON.stringify({
        bookName: track.bookName,
        chapter: track.chapter,
        timeSeconds: Math.floor(time),
      });
      navigator.sendBeacon('/api/progress/playback-state', new Blob([body], { type: 'application/json' }));
      const threshold = getCompletionThreshold(track.bookName, track.chapter);
      if (dur > 0 && (time / dur) >= threshold) {
        markCompleteBeacon(track.bookName, track.chapter);
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const track = currentTrackRef.current;
        const time = currentTimeRef.current;
        const dur = durationRef.current;
        if (!track?.bookName || !track?.chapter || time <= 0) return;
        // Skip saving if still within the post-transition guard window.
        if (Date.now() - trackChangedAtRef.current < TRANSITION_GUARD_MS) return;
        const body = JSON.stringify({
          bookName: track.bookName,
          chapter: track.chapter,
          timeSeconds: Math.floor(time),
        });
        navigator.sendBeacon('/api/progress/playback-state', new Blob([body], { type: 'application/json' }));
        const threshold = getCompletionThreshold(track.bookName, track.chapter);
        if (dur > 0 && (time / dur) >= threshold) {
          markCompleteBeacon(track.bookName, track.chapter);
        }
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated, markCompleteBeacon]);
}
