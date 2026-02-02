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
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioSrc, setAudioSrc] = useState<string>('');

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
    setIsLoading(true);
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    setError(null);
    setAudioSrc(track.audioUrl);
  }, []);

  useEffect(() => {
    if (audioSrc && audioRef.current) {
      console.log('[GlobalAudio] Loading audio src:', audioSrc);
      const audio = audioRef.current;
      
      // Wait for the audio to be ready before playing
      const handleCanPlayThrough = () => {
        console.log('[GlobalAudio] Audio can play through, starting playback');
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.then(() => {
            console.log('[GlobalAudio] Playback started successfully');
          }).catch((err) => {
            console.error('[GlobalAudio] Playback failed:', err);
            setIsLoading(false);
            if (err.name === 'NotAllowedError') {
              setError('Tap to play audio');
            } else {
              setError('Unable to play audio');
            }
          });
        }
        audio.removeEventListener('canplaythrough', handleCanPlayThrough);
      };
      
      audio.addEventListener('canplaythrough', handleCanPlayThrough);
      audio.load();
      
      // Fallback: try to play after a short delay if canplaythrough doesn't fire
      const fallbackTimeout = setTimeout(() => {
        if (audio.readyState >= 3) { // HAVE_FUTURE_DATA or higher
          console.log('[GlobalAudio] Fallback: attempting playback');
          audio.play().catch(err => {
            console.error('[GlobalAudio] Fallback playback failed:', err);
          });
        }
      }, 1000);
      
      return () => {
        audio.removeEventListener('canplaythrough', handleCanPlayThrough);
        clearTimeout(fallbackTimeout);
      };
    }
  }, [audioSrc]);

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
