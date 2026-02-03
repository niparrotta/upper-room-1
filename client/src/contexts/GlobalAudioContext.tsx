import { createContext, useContext, useState, useRef, useCallback, useEffect, ReactNode } from "react";

export interface AudioTrack {
  type: 'scripture' | 'meditation';
  audioUrl: string;
  title: string;
  subtitle?: string;
  bookName?: string;
  chapter?: number;
}

interface GlobalAudioContextType {
  currentTrack: AudioTrack | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  isLoading: boolean;
  hasEnded: boolean;
  error: string | null;
  play: (track: AudioTrack) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  seek: (time: number) => void;
  clearEnded: () => void;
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
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioSrc, setAudioSrc] = useState<string>('');

  // iOS audio unlock: Play/pause immediately on first interaction to "unlock" audio context
  useEffect(() => {
    const unlockAudio = () => {
      if (audioUnlockedRef.current || !audioRef.current) return;
      
      const audio = audioRef.current;
      // iOS requires a play() call from user gesture to unlock audio
      // Play and immediately pause a silent state
      audio.volume = 0;
      audio.play().then(() => {
        audio.pause();
        audio.volume = 1;
        audioUnlockedRef.current = true;
        console.log('[GlobalAudio] Audio unlocked for iOS');
      }).catch(() => {
        // Expected to fail if no src, that's ok
      });
      
      // Remove listeners after first attempt
      document.removeEventListener('touchstart', unlockAudio);
      document.removeEventListener('click', unlockAudio);
    };

    document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    document.addEventListener('click', unlockAudio, { once: true });

    return () => {
      document.removeEventListener('touchstart', unlockAudio);
      document.removeEventListener('click', unlockAudio);
    };
  }, []);

  const handleTimeUpdate = useCallback(() => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime || 0);
    }
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration || 0);
      setIsLoading(false);
      setError(null);
    }
  }, []);

  const handleEnded = useCallback(() => {
    setIsPlaying(false);
    setHasEnded(true);
  }, []);

  const handleError = useCallback(() => {
    console.error('Audio playback error');
    setIsLoading(false);
    setIsPlaying(false);
    setError('Unable to play audio. Please try again.');
  }, []);

  const handleWaiting = useCallback(() => {
    setIsLoading(true);
  }, []);

  const handleCanPlay = useCallback(() => {
    setIsLoading(false);
    setError(null);
  }, []);

  const handlePlay = useCallback(() => {
    setIsPlaying(true);
    setHasEnded(false);
    setError(null);
  }, []);

  const handlePause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const handleLoadStart = useCallback(() => {
    setIsLoading(true);
    setError(null);
  }, []);

  const play = useCallback(async (track: AudioTrack) => {
    console.log('[GlobalAudio] play() called with:', track.title, track.audioUrl);
    
    if (!audioRef.current) {
      console.error('[GlobalAudio] No audio element ref');
      return;
    }
    
    const audio = audioRef.current;
    
    // Set state
    setIsLoading(true);
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    setError(null);
    setAudioSrc(track.audioUrl);
    
    // CRITICAL for iOS: Set src and call play() synchronously in the same user gesture
    // This preserves the user interaction context required by iOS autoplay policy
    audio.src = track.audioUrl;
    audio.load();
    
    try {
      console.log('[GlobalAudio] Attempting immediate play (for iOS)');
      await audio.play();
      console.log('[GlobalAudio] Playback started successfully');
    } catch (err: any) {
      console.error('[GlobalAudio] Immediate play failed:', err);
      
      // If it's a loading issue, the audio will auto-play when ready via canplay event
      if (err.name === 'NotAllowedError') {
        setError('Tap to play audio');
        setIsLoading(false);
      } else if (err.name === 'AbortError') {
        // This often happens when audio isn't loaded yet - it will play when ready
        console.log('[GlobalAudio] AbortError - waiting for audio to load');
      } else {
        // For other errors, try again when canplay fires
        console.log('[GlobalAudio] Will retry on canplay event');
      }
    }
  }, []);

  // Handle auto-play when audio becomes ready (fallback for when immediate play fails)
  useEffect(() => {
    if (!audioSrc || !audioRef.current) return;
    
    const audio = audioRef.current;
    
    const handleCanPlay = () => {
      console.log('[GlobalAudio] canplay event fired, readyState:', audio.readyState);
      // Only try to play if we're not already playing
      if (audio.paused && !error) {
        console.log('[GlobalAudio] Attempting play on canplay');
        audio.play().catch(err => {
          console.error('[GlobalAudio] canplay play failed:', err);
        });
      }
    };
    
    audio.addEventListener('canplay', handleCanPlay);
    
    return () => {
      audio.removeEventListener('canplay', handleCanPlay);
    };
  }, [audioSrc, error]);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const resume = useCallback(async () => {
    if (audioRef.current) {
      try {
        await audioRef.current.play();
      } catch (err) {
        console.error('Resume failed:', err);
        setError('Unable to resume audio');
      }
    }
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setAudioSrc('');
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    setError(null);
  }, []);

  const seek = useCallback((time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  }, []);

  const clearEnded = useCallback(() => {
    setHasEnded(false);
  }, []);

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
        play,
        pause,
        resume,
        stop,
        seek,
        clearEnded,
      }}
    >
      {children}
      <audio
        ref={audioRef}
        src={audioSrc || undefined}
        preload="auto"
        playsInline
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
        onEnded={handleEnded}
        onError={audioSrc ? handleError : undefined}
        onWaiting={handleWaiting}
        onCanPlay={handleCanPlay}
        onPlay={handlePlay}
        onPause={handlePause}
        onLoadStart={audioSrc ? handleLoadStart : undefined}
        style={{ display: 'none' }}
      />
    </GlobalAudioContext.Provider>
  );
}
