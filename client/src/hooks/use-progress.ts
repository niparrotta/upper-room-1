import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { UserProgress, LogProgressRequest } from "@shared/schema";

const userTimezone = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
})();

export function useProgress() {
  const { isAuthenticated } = useAuth();
  const tzParam = userTimezone ? `?tz=${encodeURIComponent(userTimezone)}` : '';
  return useQuery<UserProgress>({
    queryKey: ["/api/progress", userTimezone ?? 'utc'],
    queryFn: async () => {
      const res = await fetch(`/api/progress${tzParam}`, { credentials: 'include' });
      if (!res.ok) throw new Error(`${res.status}: ${res.statusText}`);
      return res.json();
    },
    enabled: isAuthenticated,
    retry: 2,
  });
}

export function useLogProgress() {
  const { isAuthenticated } = useAuth();
  return useMutation({
    mutationFn: async (data: LogProgressRequest) => {
      if (!isAuthenticated) return { success: false };
      const response = await apiRequest("POST", "/api/progress", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress"] });
    },
  });
}
