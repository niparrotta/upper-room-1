import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from "react";
import { useGlobalAudio } from "@/contexts/GlobalAudioContext";
import type { AudioTrack } from "@/contexts/GlobalAudioContext";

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
  isConnected: boolean;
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

export function ListeningSessionProvider({ children }: { children: ReactNode }) {
  const globalAudio = useGlobalAudio();
  const [state, setState] = useState<SessionState>({
    code: null,
    role: null,
    participantCount: 1,
    hostDisplayName: null,
    isConnected: false,
  });

  const sseRef = useRef<EventSource | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const roleRef = useRef<SessionRole>(null);
  const codeRef = useRef<string | null>(null);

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

  // Broadcast helper for host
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

  // Host: sync on play/pause and track changes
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

  // Host: sync position on seek (detect larger-than-natural jumps in currentTime)
  const prevTimeRef = useRef<number>(0);
  useEffect(() => {
    if (state.role !== 'host') {
      prevTimeRef.current = globalAudio.currentTime;
      return;
    }
    const diff = Math.abs(globalAudio.currentTime - prevTimeRef.current);
    const isSeeked = diff > 3 && diff < 3600;
    prevTimeRef.current = globalAudio.currentTime;
    if (isSeeked) {
      broadcastHostState({ positionSeconds: Math.floor(globalAudio.currentTime) });
    }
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

  const startHeartbeat = useCallback((code: string) => {
    stopHeartbeat();
    heartbeatRef.current = setInterval(() => {
      broadcastHostState();
    }, 5000);
  }, [stopHeartbeat, broadcastHostState]);

  const disconnectSSE = useCallback(() => {
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
  }, []);

  const connectSSE = useCallback((code: string) => {
    disconnectSSE();

    const es = new EventSource(`/api/sessions/${code}/stream`);
    sseRef.current = es;

    es.onopen = () => setState(prev => ({ ...prev, isConnected: true }));

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const role = roleRef.current;

        if (data.type === 'participants') {
          setState(prev => ({ ...prev, participantCount: data.count }));
          return;
        }

        if (data.type === 'ended') {
          setState({ code: null, role: null, participantCount: 1, hostDisplayName: null, isConnected: false });
          disconnectSSE();
          stopHeartbeat();
          if (role === 'participant') audioActionsRef.current.stop();
          return;
        }

        if (data.type === 'state') {
          if (data.participantCount !== undefined) {
            setState(prev => ({ ...prev, participantCount: data.participantCount }));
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
    };
  }, [disconnectSSE, stopHeartbeat]);

  const startSession = useCallback(async () => {
    try {
      // If currently a participant, leave the previous session first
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
      setState({ code, role: 'host', participantCount: 1, hostDisplayName: null, isConnected: true });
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
    setState({ code: null, role: null, participantCount: 1, hostDisplayName: null, isConnected: false });
  }, [disconnectSSE, stopHeartbeat]);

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
      setState({
        code: data.code,
        role: 'participant',
        participantCount: data.participantCount || 2,
        hostDisplayName: data.hostDisplayName || 'Someone',
        isConnected: false,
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
    setState({ code: null, role: null, participantCount: 1, hostDisplayName: null, isConnected: false });
    audioActionsRef.current.stop();
  }, [disconnectSSE, stopHeartbeat, stopParticipantPing]);

  useEffect(() => {
    return () => {
      disconnectSSE();
      stopHeartbeat();
      stopParticipantPing();
    };
  }, [disconnectSSE, stopHeartbeat, stopParticipantPing]);

  return (
    <ListeningSessionContext.Provider value={{ ...state, startSession, endSession, joinSession, leaveSession }}>
      {children}
    </ListeningSessionContext.Provider>
  );
}
