import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { UserProgress, LogProgressRequest } from "@shared/schema";

export function useProgress() {
  return useQuery<UserProgress>({
    queryKey: ["/api/progress"],
  });
}

export function useLogProgress() {
  return useMutation({
    mutationFn: async (data: LogProgressRequest) => {
      const response = await apiRequest("POST", "/api/progress", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/progress"] });
    },
  });
}
