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
  const audioRef = useRef<HTMLAudioElement>(new Audio());
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    audio.preload = "auto";
    
    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };
    
    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
      setIsLoading(false);
    };
    
    const handleEnded = () => {
      setIsPlaying(false);
      setHasEnded(true);
    };
    
    const handleError = (e: Event) => {
      console.error('Audio playback error:', e);
      setIsLoading(false);
      setIsPlaying(false);
    };

    const handleWaiting = () => {
      setIsLoading(true);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setHasEnded(false);
    };

    const handlePause = () => {
      setIsPlaying(false);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.pause();
      audio.src = '';
    };
  }, []);

  const play = useCallback(async (track: AudioTrack) => {
    const audio = audioRef.current;
    
    setIsLoading(true);
    setCurrentTrack(track);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
    
    audio.src = track.audioUrl;
    audio.load();
    
    try {
      await audio.play();
    } catch (err) {
      console.error('Playback failed:', err);
      setIsLoading(false);
    }
  }, []);

  const pause = useCallback(() => {
    audioRef.current.pause();
  }, []);

  const resume = useCallback(async () => {
    try {
      await audioRef.current.play();
    } catch (err) {
      console.error('Resume failed:', err);
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    audio.pause();
    audio.currentTime = 0;
    audio.src = '';
    setCurrentTrack(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setHasEnded(false);
  }, []);

  const seek = useCallback((time: number) => {
    audioRef.current.currentTime = time;
    setCurrentTime(time);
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
        play,
        pause,
        resume,
        stop,
        seek,
        clearEnded,
      }}
    >
      {children}
    </GlobalAudioContext.Provider>
  );
}
