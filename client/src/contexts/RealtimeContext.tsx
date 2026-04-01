import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";

type RealtimeEvent =
  | { type: "connected"; userId: string }
  | { type: "pong" }
  | { type: "friend_request"; fromUserId: string; fromName: string }
  | { type: "friend_accepted"; fromUserId: string; fromName: string }
  | { type: "friend_declined"; fromUserId: string }
  | { type: "encouragement"; fromUserId: string; message: string }
  | { type: "verse_message"; fromUserId: string; verseReference: string }
  | { type: "session_live"; hostUserId: string; hostName: string; code: string }
  | { type: "institution_post"; institutionSlug: string; institutionId: number; postId: number }
  | { type: "institution_amen"; institutionSlug: string; institutionId: number; postId: number };

interface RealtimeContextValue {
  isConnected: boolean;
}

const RealtimeContext = createContext<RealtimeContextValue>({ isConnected: false });

export function useRealtime() {
  return useContext(RealtimeContext);
}

const BASE_DELAY_MS = 2_000;
const MAX_DELAY_MS = 60_000;
const PING_INTERVAL_MS = 25_000;

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const attemptRef = useRef(0);
  const intentionalCloseRef = useRef(false);

  function clearPing() {
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
  }

  function clearReconnect() {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }

  function handleMessage(event: RealtimeEvent) {
    switch (event.type) {
      case "connected":
        attemptRef.current = 0;
        break;

      case "friend_request":
      case "friend_accepted":
      case "friend_declined":
        queryClient.invalidateQueries({ queryKey: ["/api/social/friends"] });
        queryClient.invalidateQueries({ queryKey: ["/api/social/notifications"] });
        break;

      case "encouragement":
        queryClient.invalidateQueries({ queryKey: ["/api/social/notifications"] });
        queryClient.invalidateQueries({ queryKey: ["/api/social/encouragements"] });
        break;

      case "verse_message":
        queryClient.invalidateQueries({ queryKey: ["/api/verse-messages"] });
        queryClient.invalidateQueries({ queryKey: ["/api/social/notifications"] });
        break;

      case "session_live":
        queryClient.invalidateQueries({ queryKey: ["/api/sessions"] });
        break;

      case "institution_post":
        queryClient.invalidateQueries({ queryKey: [`/api/institutions/${event.institutionSlug}/posts`] });
        queryClient.invalidateQueries({ queryKey: ["/api/institutions", event.institutionSlug, "posts"] });
        break;

      case "institution_amen":
        queryClient.invalidateQueries({ queryKey: [`/api/institutions/${event.institutionSlug}/posts`] });
        queryClient.invalidateQueries({ queryKey: ["/api/institutions", event.institutionSlug, "posts"] });
        break;
    }
  }

  async function connect() {
    if (!isAuthenticated) return;
    if (wsRef.current && wsRef.current.readyState < WebSocket.CLOSING) return;

    let token: string;
    try {
      const res = await fetch("/api/ws/token");
      if (!res.ok) return;
      const data = await res.json();
      token = data.token;
    } catch {
      scheduleReconnect();
      return;
    }

    const proto = window.location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = `${proto}://${window.location.host}/ws?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    intentionalCloseRef.current = false;

    ws.onopen = () => {
      setIsConnected(true);
      clearReconnect();
      clearPing();
      pingIntervalRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, PING_INTERVAL_MS);
    };

    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as RealtimeEvent;
        handleMessage(event);
      } catch {}
    };

    ws.onclose = () => {
      setIsConnected(false);
      clearPing();
      if (!intentionalCloseRef.current) {
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  function scheduleReconnect() {
    clearReconnect();
    const delay = Math.min(BASE_DELAY_MS * 2 ** attemptRef.current, MAX_DELAY_MS);
    attemptRef.current++;
    reconnectTimeoutRef.current = setTimeout(() => {
      connect();
    }, delay);
  }

  function disconnect() {
    intentionalCloseRef.current = true;
    clearPing();
    clearReconnect();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsConnected(false);
    attemptRef.current = 0;
  }

  useEffect(() => {
    if (!isAuthenticated) {
      disconnect();
      return;
    }
    connect();

    const handleVisibility = () => {
      if (!document.hidden && !wsRef.current) {
        connect();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      disconnect();
    };
  }, [isAuthenticated]);

  return (
    <RealtimeContext.Provider value={{ isConnected }}>
      {children}
    </RealtimeContext.Provider>
  );
}
