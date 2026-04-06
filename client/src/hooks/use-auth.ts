import { useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/models/auth";
import { queryClient as qc } from "@/lib/queryClient";

async function fetchUser(): Promise<User | null> {
  const response = await fetch("/api/auth/user", {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

async function logout(): Promise<void> {
  qc.removeQueries({ queryKey: ['/api/social/friends'] });
  qc.removeQueries({ queryKey: ['/api/social/friends/pending'] });
  qc.removeQueries({ queryKey: ['/api/social/notifications'] });
  qc.removeQueries({ queryKey: ['/api/verse-messages/received'] });
  qc.removeQueries({ queryKey: ['/api/verse-messages/sent'] });
  qc.removeQueries({ queryKey: ['/api/verse-messages/thread'] });

  try { sessionStorage.removeItem('pendingShareFriend'); } catch {}

  window.location.href = "/api/logout";
}

const SESSION_TOUCH_INTERVAL = 5 * 60 * 1000;

export function useAuth() {
  const queryClient = useQueryClient();
  const touchIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchUser,
    retry: 1,
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchInterval: 1000 * 60 * 10,
  });

  useEffect(() => {
    if (!user) {
      if (touchIntervalRef.current) {
        clearInterval(touchIntervalRef.current);
        touchIntervalRef.current = null;
      }
      return;
    }

    const touchSession = () => {
      fetch("/api/auth/touch", {
        method: "POST",
        credentials: "include",
      }).catch(() => {});
    };

    touchSession();

    touchIntervalRef.current = setInterval(touchSession, SESSION_TOUCH_INTERVAL);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        touchSession();
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (touchIntervalRef.current) {
        clearInterval(touchIntervalRef.current);
        touchIntervalRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user, queryClient]);

  const logoutMutation = useMutation({
    mutationFn: logout,
    onSuccess: () => {
      queryClient.setQueryData(["/api/auth/user"], null);
    },
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    logout: logoutMutation.mutate,
    isLoggingOut: logoutMutation.isPending,
  };
}
