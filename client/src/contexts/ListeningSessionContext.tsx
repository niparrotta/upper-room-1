import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import type { AudioTrack } from "@/contexts/GlobalAudioContext";
import { ENABLE_ROOMS } from "@/lib/featureFlags";

function getOrCreateGuestToken(): string {
  const key = 'listen_together_guest_token';
  let token = localStorage.getItem(key);
  if (!token) {
    token = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
    localStorage.setItem(key, token);
  }
  return token;
}

export type SessionRole = 'host' | 'participant' | null;

interface SessionState {
  code: string | null;
  role: SessionRole;
  participantCount: number;
  hostDisplayName: string | null;
  hostAvatarUrl: string | null;
  isConnected: boolean;
  isReconnecting: boolean;
  hostIsPlaying: boolean;
  hostBook: string | null;
  hostChapter: number | null;
}

interface ListeningSessionContextType extends SessionState {
  startSession: () => Promise<{ code: string } | null>;
  endSession: () => Promise<void>;
  joinSession: (code: string) => Promise<boolean>;
  leaveSession: () => Promise<void>;
}

const ListeningSessionContext = createContext<ListeningSessionContextType | null>(null);

export function useListeningSession() {
  const ctx = useContext(ListeningSessionContext);
  if (!ctx) throw new Error("useListeningSession must be used within ListeningSessionProvider");
  return ctx;
}

function buildTrackPayload(track: AudioTrack | null) {
  if (!track) return null;
  return {
    type: 'scripture',
    audioUrl: track.audioUrl,
    title: track.title,
    subtitle: track.subtitle,
    bookName: track.bookName,
    chapter: track.chapter,
    fullReference: track.fullReference,
    sourceRoute: track.sourceRoute,
  };
}

const EMPTY_STATE: SessionState = {
  code: null,
  role: null,
  participantCount: 1,
  hostDisplayName: null,
  hostAvatarUrl: null,
  isConnected: false,
  isReconnecting: false,
  hostIsPlaying: false,
  hostBook: null,
  hostChapter: null,
};

function ListeningSessionProviderDisabled({ children }: { children: ReactNode }) {
  const value: ListeningSessionContextType = {
    ...EMPTY_STATE,
    startSession: async () => null,
    endSession: async () => {},
    joinSession: async () => false,
    leaveSession: async () => {},
  };
  return (
    <ListeningSessionContext.Provider value={value}>
      {children}
    </ListeningSessionContext.Provider>
  );
}

export function ListeningSessionProvider({ children }: { children: ReactNode }) {
  if (!ENABLE_ROOMS) return <ListeningSessionProviderDisabled>{children}</ListeningSessionProviderDisabled>;
  return <ListeningSessionProviderActive>{children}</ListeningSessionProviderActive>;
}

function ListeningSessionProviderActive({ children }: { children: ReactNode }) {
  const globalAudio = useGlobalAudio();
  const [state, setState] = useState<SessionState>(EMPTY_STATE);

  const sseRef = useRef<EventSource | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const roleRef = useRef<SessionRole>(null);
  const codeRef = useRef<string | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectCountRef = useRef(0);

  const audioActionsRef = useRef(globalAudio);
  const isPlayingRef = useRef(globalAudio.isPlaying);
  const currentTrackRef = useRef(globalAudio.currentTrack);
  const currentTimeRef = useRef(globalAudio.currentTime);

  useEffect(() => { audioActionsRef.current = globalAudio; });
  useEffect(() => { isPlayingRef.current = globalAudio.isPlaying; }, [globalAudio.isPlaying]);
  useEffect(() => { currentTrackRef.current = globalAudio.currentTrack; }, [globalAudio.currentTrack]);
  useEffect(() => { currentTimeRef.current = globalAudio.currentTime; }, [globalAudio.currentTime]);

  useEffect(() => { roleRef.current = state.role; }, [state.role]);
  useEffect(() => { codeRef.current = state.code; }, [state.code]);

  const broadcastHostState = useCallback((overrides?: { isPlaying?: boolean; positionSeconds?: number; currentTrack?: AudioTrack | null }) => {
    const code = codeRef.current;
    if (!code || roleRef.current !== 'host') return;
    const track = overrides?.currentTrack !== undefined ? overrides.currentTrack : currentTrackRef.current;
    const isPlaying = overrides?.isPlaying !== undefined ? overrides.isPlaying : isPlayingRef.current;
    const positionSeconds = overrides?.positionSeconds !== undefined ? overrides.positionSeconds : Math.floor(currentTimeRef.current);
    fetch(`/api/sessions/${code}/state`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isPlaying, positionSeconds, currentTrack: buildTrackPayload(track ?? null) }),
    }).catch(() => {});
  }, []);

  const lastBroadcastedPlayingRef = useRef<boolean | null>(null);
  const lastBroadcastedTrackRef = useRef<string | null>(null);

  useEffect(() => {
    if (state.role !== 'host' || !state.code) return;
    const trackUrl = globalAudio.currentTrack?.audioUrl ?? null;
    const playingChanged = lastBroadcastedPlayingRef.current !== globalAudio.isPlaying;
    const trackChanged = lastBroadcastedTrackRef.current !== trackUrl;
    if (!playingChanged && !trackChanged) return;
    lastBroadcastedPlayingRef.current = globalAudio.isPlaying;
    lastBroadcastedTrackRef.current = trackUrl;
    broadcastHostState({
      isPlaying: globalAudio.isPlaying,
      positionSeconds: Math.floor(globalAudio.currentTime),
      currentTrack: globalAudio.currentTrack ?? null,
    });
  }, [state.role, state.code, globalAudio.isPlaying, globalAudio.currentTrack, broadcastHostState]);

  const prevTimeRef = useRef<number>(0);
  useEffect(() => {
    if (state.role !== 'host') {
      prevTimeRef.current = globalAudio.currentTime;
      return;
    }
    const diff = Math.abs(globalAudio.currentTime - prevTimeRef.current);
    const isSeeked = diff > 3 && diff < 3600;
    prevTimeRef.current = globalAudio.currentTime;
    if (isSeeked) broadcastHostState({ positionSeconds: Math.floor(globalAudio.currentTime) });
  }, [state.role, globalAudio.currentTime, broadcastHostState]);

  const participantPingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopParticipantPing = useCallback(() => {
    if (participantPingRef.current) {
      clearInterval(participantPingRef.current);
      participantPingRef.current = null;
    }
  }, []);

  const startParticipantPing = useCallback((code: string) => {
    stopParticipantPing();
    const guestToken = getOrCreateGuestToken();
    const ping = () => {
      fetch(`/api/sessions/${code}/ping`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestToken }),
      }).catch(() => {});
    };
    ping();
    participantPingRef.current = setInterval(ping, 30000);
  }, [stopParticipantPing]);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const startHeartbeat = useCallback((_code: string) => {
    stopHeartbeat();
    heartbeatRef.current = setInterval(() => { broadcastHostState(); }, 5000);
  }, [stopHeartbeat, broadcastHostState]);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const disconnectSSE = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
  }, []);

  const connectSSERef = useRef<(code: string) => void>(() => {});

  const connectSSE = useCallback((code: string) => {
    disconnectSSE();
    clearReconnectTimer();

    const es = new EventSource(`/api/sessions/${code}/stream`);
    sseRef.current = es;

    es.onopen = () => {
      setState(prev => ({ ...prev, isConnected: true, isReconnecting: false }));
      reconnectCountRef.current = 0;
      clearReconnectTimer();
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const role = roleRef.current;

        if (data.type === 'participants') {
          setState(prev => ({ ...prev, participantCount: data.count }));
          return;
        }

        if (data.type === 'ended') {
          setState({ ...EMPTY_STATE });
          disconnectSSE();
          stopHeartbeat();
          clearReconnectTimer();
          reconnectCountRef.current = 0;
          if (role === 'participant') audioActionsRef.current.stop();
          return;
        }

        if (data.type === 'state') {
          if (data.participantCount !== undefined) {
            setState(prev => ({ ...prev, participantCount: data.participantCount }));
          }

          if (data.currentTrack !== undefined || data.isPlaying !== undefined) {
            setState(prev => ({
              ...prev,
              hostIsPlaying: data.isPlaying ?? prev.hostIsPlaying,
              hostBook: data.currentTrack?.bookName ?? prev.hostBook,
              hostChapter: data.currentTrack?.chapter ?? prev.hostChapter,
            }));
          }

          if (role !== 'participant') return;

          const { isPlaying: hostPlaying, positionSeconds, currentTrack: hostTrack } = data;

          if (hostTrack?.audioUrl && hostTrack.audioUrl !== currentTrackRef.current?.audioUrl) {
            const track: AudioTrack = {
              type: 'scripture',
              audioUrl: hostTrack.audioUrl,
              title: hostTrack.title,
              subtitle: hostTrack.subtitle,
              bookName: hostTrack.bookName,
              chapter: hostTrack.chapter,
              fullReference: hostTrack.fullReference,
              sourceRoute: hostTrack.sourceRoute,
            };
            audioActionsRef.current.play(track);
            if (positionSeconds > 3) setTimeout(() => audioActionsRef.current.seek(positionSeconds), 600);
            if (!hostPlaying) setTimeout(() => audioActionsRef.current.pause(), 800);
          } else if (hostTrack?.audioUrl) {
            const drift = Math.abs(currentTimeRef.current - positionSeconds);
            if (drift > 3) audioActionsRef.current.seek(positionSeconds);
            if (hostPlaying && !isPlayingRef.current) audioActionsRef.current.resume();
            else if (!hostPlaying && isPlayingRef.current) audioActionsRef.current.pause();
          }
        }
      } catch {}
    };

    es.onerror = () => {
      setState(prev => ({ ...prev, isConnected: false }));
      if (roleRef.current !== null && codeRef.current) {
        const count = reconnectCountRef.current;
        if (count < 8) {
          setState(prev => ({ ...prev, isReconnecting: true }));
          const delay = Math.min(1000 * Math.pow(2, count), 20000);
          reconnectTimerRef.current = setTimeout(() => {
            if (roleRef.current !== null && codeRef.current) {
              reconnectCountRef.current += 1;
              connectSSERef.current(codeRef.current);
            }
          }, delay);
        }
      }
    };
  }, [disconnectSSE, stopHeartbeat, clearReconnectTimer]);

  useEffect(() => { connectSSERef.current = connectSSE; }, [connectSSE]);

  const startSession = useCallback(async () => {
    try {
      if (roleRef.current === 'participant' && codeRef.current) {
        const prevCode = codeRef.current;
        const guestToken = getOrCreateGuestToken();
        await fetch(`/api/sessions/${prevCode}/leave`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ guestToken }),
        }).catch(() => {});
        disconnectSSE();
        stopParticipantPing();
      }
      const { currentTrack, isPlaying, currentTime } = audioActionsRef.current;
      const res = await fetch('/api/sessions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          isPlaying,
          positionSeconds: Math.floor(currentTime),
          currentTrack: buildTrackPayload(currentTrack),
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const { code } = data;
      lastBroadcastedPlayingRef.current = isPlaying;
      lastBroadcastedTrackRef.current = currentTrack?.audioUrl ?? null;
      reconnectCountRef.current = 0;
      setState({
        code,
        role: 'host',
        participantCount: 1,
        hostDisplayName: null,
        hostAvatarUrl: null,
        isConnected: true,
        isReconnecting: false,
        hostIsPlaying: isPlaying,
        hostBook: currentTrack?.bookName ?? null,
        hostChapter: currentTrack?.chapter ?? null,
      });
      connectSSE(code);
      startHeartbeat(code);
      return { code };
    } catch {
      return null;
    }
  }, [connectSSE, startHeartbeat, disconnectSSE, stopParticipantPing]);

  const endSession = useCallback(async () => {
    const code = codeRef.current;
    if (!code) return;
    await fetch(`/api/sessions/${code}`, { method: 'DELETE', credentials: 'include' }).catch(() => {});
    disconnectSSE();
    stopHeartbeat();
    clearReconnectTimer();
    reconnectCountRef.current = 0;
    setState({ ...EMPTY_STATE });
  }, [disconnectSSE, stopHeartbeat, clearReconnectTimer]);

  const joinSession = useCallback(async (code: string) => {
    try {
      const guestToken = getOrCreateGuestToken();
      const res = await fetch(`/api/sessions/${code.toUpperCase()}/join`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      reconnectCountRef.current = 0;
      setState({
        code: data.code,
        role: 'participant',
        participantCount: data.participantCount || 2,
        hostDisplayName: data.hostDisplayName || 'Someone',
        hostAvatarUrl: data.hostAvatarUrl || null,
        isConnected: false,
        isReconnecting: false,
        hostIsPlaying: data.isPlaying || false,
        hostBook: data.currentTrack?.bookName || null,
        hostChapter: data.currentTrack?.chapter || null,
      });
      if (data.currentTrack?.audioUrl) {
        const track: AudioTrack = {
          type: 'scripture',
          audioUrl: data.currentTrack.audioUrl,
          title: data.currentTrack.title,
          subtitle: data.currentTrack.subtitle,
          bookName: data.currentTrack.bookName,
          chapter: data.currentTrack.chapter,
          fullReference: data.currentTrack.fullReference,
          sourceRoute: data.currentTrack.sourceRoute,
        };
        audioActionsRef.current.play(track);
        if (data.positionSeconds > 3) setTimeout(() => audioActionsRef.current.seek(data.positionSeconds), 600);
        if (!data.isPlaying) setTimeout(() => audioActionsRef.current.pause(), 800);
      }
      connectSSE(data.code);
      startParticipantPing(data.code);
      return true;
    } catch {
      return false;
    }
  }, [connectSSE, startParticipantPing]);

  const leaveSession = useCallback(async () => {
    const code = codeRef.current;
    if (!code) return;
    const guestToken = getOrCreateGuestToken();
    await fetch(`/api/sessions/${code}/leave`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guestToken }),
    }).catch(() => {});
    disconnectSSE();
    stopHeartbeat();
    stopParticipantPing();
    clearReconnectTimer();
    reconnectCountRef.current = 0;
    setState({ ...EMPTY_STATE });
    audioActionsRef.current.stop();
  }, [disconnectSSE, stopHeartbeat, stopParticipantPing, clearReconnectTimer]);

  useEffect(() => {
    return () => {
      disconnectSSE();
      stopHeartbeat();
      stopParticipantPing();
      clearReconnectTimer();
    };
  }, [disconnectSSE, stopHeartbeat, stopParticipantPing, clearReconnectTimer]);

  return (
    <ListeningSessionContext.Provider value={{ ...state, startSession, endSession, joinSession, leaveSession }}>
      {children}
    </ListeningSessionContext.Provider>
  );
}
