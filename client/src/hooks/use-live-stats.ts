import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { GlobalListenerStats } from "@shared/schema";

const userTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function useLiveStats() {
  const queryClient = useQueryClient();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const url = `/api/stats/stream?tz=${encodeURIComponent(userTz)}`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const stats: GlobalListenerStats = JSON.parse(event.data);
        queryClient.setQueryData(["/api/stats/global"], stats);
      } catch {}
    };

    es.onerror = () => {
      es.close();
      setTimeout(() => {
        if (eventSourceRef.current === es) {
          const reconnect = new EventSource(url);
          eventSourceRef.current = reconnect;
          reconnect.onmessage = es.onmessage;
          reconnect.onerror = es.onerror;
        }
      }, 5000);
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [queryClient]);
}

export { userTz };
