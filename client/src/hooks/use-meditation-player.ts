import { useState, useCallback, useEffect, useRef } from 'react';
import { MEDITATIONS, type MeditationItem, getMeditationScript, getDefaultAudioUrl, getPersonalizedAudioUrl } from '@/lib/meditationData';

interface PlayerState {
  isPlaying: boolean;
  currentMeditationId: number | null;
  currentRepeat: number;
  loopModeEnabled: boolean;
  playlistPosition: number;
}

export interface PersonalizedAudioConfig {
  enabled: boolean;
  userId: string;
  availableMeditationIds: number[];
}

export interface MeditationPlayerHook {
  isPlaying: boolean;
  currentMeditation: MeditationItem | null;
  currentRepeat: number;
  totalRepeats: number;
  playlistPosition: number;
  playlistTotal: number;
  loopModeEnabled: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  
  play: (meditationId: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  next: () => void;
  previous: () => void;
  startLoopAll: () => void;
  stopLoopAll: () => void;
  setLoopMode: (enabled: boolean) => void;
  getCurrentScript: () => string;
  getCurrentAudioUrl: () => string;
}

const REPEATS_PER_MEDITATION = 3;

export function useMeditationPlayer(
  language: 'en' | 'es' | 'it', 
  gender: 'male' | 'female',
  personalizedAudio?: PersonalizedAudioConfig
): MeditationPlayerHook {
  const [state, setState] = useState<PlayerState>({
    isPlaying: false,
    currentMeditationId: null,
    currentRepeat: 1,
    loopModeEnabled: false,
    playlistPosition: 0,
  });
  
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentMeditation = state.currentMeditationId 
    ? MEDITATIONS.find(m => m.id === state.currentMeditationId) || null
    : null;

  const getAudioUrl = useCallback((meditationId: number) => {
    if (personalizedAudio?.enabled && personalizedAudio.availableMeditationIds.includes(meditationId)) {
      return getPersonalizedAudioUrl(meditationId, language, personalizedAudio.userId);
    }
    return getDefaultAudioUrl(meditationId, language, gender);
  }, [language, gender, personalizedAudio]);

  const play = useCallback((meditationId: number) => {
    const meditation = MEDITATIONS.find(m => m.id === meditationId);
    if (!meditation) return;
    
    const position = MEDITATIONS.findIndex(m => m.id === meditationId);
    
    if (audioRef.current) {
      const audioUrl = getAudioUrl(meditationId);
      audioRef.current.src = audioUrl;
      audioRef.current.currentTime = 0;
    }
    
    setState(prev => ({
      ...prev,
      isPlaying: true,
      currentMeditationId: meditationId,
      currentRepeat: 1,
      playlistPosition: position >= 0 ? position : 0,
    }));
  }, [getAudioUrl]);

  const pause = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setState(prev => ({ ...prev, isPlaying: false }));
  }, []);

  const resume = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.play().catch(console.error);
    }
    setState(prev => ({ ...prev, isPlaying: true }));
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setState(prev => ({
      ...prev,
      isPlaying: false,
      currentMeditationId: null,
      currentRepeat: 1,
      loopModeEnabled: false,
      playlistPosition: 0,
    }));
  }, []);

  const next = useCallback(() => {
    setState(prev => {
      if (!prev.loopModeEnabled || !prev.currentMeditationId) {
        return prev;
      }

      if (prev.currentRepeat < REPEATS_PER_MEDITATION) {
        return { ...prev, currentRepeat: prev.currentRepeat + 1 };
      }

      const nextPosition = prev.playlistPosition + 1;
      
      // Loop back to beginning when reaching the end - infinite loop
      if (nextPosition >= MEDITATIONS.length) {
        const firstMeditation = MEDITATIONS[0];
        return {
          ...prev,
          currentMeditationId: firstMeditation.id,
          currentRepeat: 1,
          playlistPosition: 0,
        };
      }

      const nextMeditation = MEDITATIONS[nextPosition];
      return {
        ...prev,
        currentMeditationId: nextMeditation.id,
        currentRepeat: 1,
        playlistPosition: nextPosition,
      };
    });
  }, []);

  const previous = useCallback(() => {
    setState(prev => {
      if (!prev.currentMeditationId) return prev;

      if (prev.currentRepeat > 1) {
        return { ...prev, currentRepeat: prev.currentRepeat - 1 };
      }

      const prevPosition = prev.playlistPosition - 1;
      if (prevPosition < 0) {
        return { ...prev, currentRepeat: 1 };
      }

      const prevMeditation = MEDITATIONS[prevPosition];
      return {
        ...prev,
        currentMeditationId: prevMeditation.id,
        currentRepeat: REPEATS_PER_MEDITATION,
        playlistPosition: prevPosition,
      };
    });
  }, []);

  const startLoopAll = useCallback(() => {
    if (MEDITATIONS.length === 0) return;
    
    const firstMeditation = MEDITATIONS[0];
    
    if (audioRef.current) {
      const audioUrl = getAudioUrl(firstMeditation.id);
      audioRef.current.src = audioUrl;
      audioRef.current.currentTime = 0;
    }
    
    setState({
      isPlaying: true,
      currentMeditationId: firstMeditation.id,
      currentRepeat: 1,
      loopModeEnabled: true,
      playlistPosition: 0,
    });
  }, [getAudioUrl]);

  const stopLoopAll = useCallback(() => {
    stop();
  }, [stop]);

  const setLoopMode = useCallback((enabled: boolean) => {
    setState(prev => ({ ...prev, loopModeEnabled: enabled }));
  }, []);

  const getCurrentScript = useCallback(() => {
    if (!currentMeditation) return '';
    return getMeditationScript(currentMeditation, language);
  }, [currentMeditation, language]);

  const getCurrentAudioUrl = useCallback(() => {
    if (!currentMeditation) return '';
    return getAudioUrl(currentMeditation.id);
  }, [currentMeditation, getAudioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      if (state.loopModeEnabled) {
        next();
      } else {
        setState(prev => ({ ...prev, isPlaying: false }));
      }
    };

    audio.addEventListener('ended', handleEnded);
    return () => audio.removeEventListener('ended', handleEnded);
  }, [state.loopModeEnabled, next]);

  const prevRepeatRef = useRef(state.currentRepeat);
  const prevMeditationIdRef = useRef(state.currentMeditationId);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !state.currentMeditationId) return;

    const audioUrl = getAudioUrl(state.currentMeditationId);
    const meditationChanged = prevMeditationIdRef.current !== state.currentMeditationId;
    const repeatChanged = prevRepeatRef.current !== state.currentRepeat;
    
    if (meditationChanged) {
      audio.src = audioUrl;
      audio.currentTime = 0;
    } else if (repeatChanged) {
      audio.currentTime = 0;
    }

    prevMeditationIdRef.current = state.currentMeditationId;
    prevRepeatRef.current = state.currentRepeat;

    if (state.isPlaying) {
      audio.play().catch(console.error);
    }
  }, [state.currentMeditationId, state.currentRepeat, state.isPlaying, getAudioUrl]);

  return {
    isPlaying: state.isPlaying,
    currentMeditation,
    currentRepeat: state.currentRepeat,
    totalRepeats: REPEATS_PER_MEDITATION,
    playlistPosition: state.playlistPosition + 1,
    playlistTotal: MEDITATIONS.length,
    loopModeEnabled: state.loopModeEnabled,
    audioRef,
    
    play,
    pause,
    resume,
    stop,
    next,
    previous,
    startLoopAll,
    stopLoopAll,
    setLoopMode,
    getCurrentScript,
    getCurrentAudioUrl,
  };
}
