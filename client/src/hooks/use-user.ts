import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import type { User } from "@shared/schema";

export function useCurrentUser() {
  const { isAuthenticated } = useAuth();
  return useQuery<User>({
    queryKey: ["/api/users/me"],
    enabled: isAuthenticated,
  });
}

export function useUpdateUser() {
  const { isAuthenticated } = useAuth();
  return useMutation({
    mutationFn: async (data: { phoneNumber?: string; email?: string }) => {
      if (!isAuthenticated) return null;
      const response = await apiRequest("PATCH", "/api/users/me", data);
      return response.json();
    },
    onSuccess: () => {
      if (isAuthenticated) {
        queryClient.invalidateQueries({ queryKey: ["/api/users/me"] });
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      }
    },
  });
}
