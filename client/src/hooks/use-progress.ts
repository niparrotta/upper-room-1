import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { UserProgress, LogProgressRequest } from "@shared/schema";

export function useProgress() {
  const { isAuthenticated } = useAuth();
  return useQuery<UserProgress>({
    queryKey: ["/api/progress"],
    enabled: isAuthenticated,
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
